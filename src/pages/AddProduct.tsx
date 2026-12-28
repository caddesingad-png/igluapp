import { useState, useRef, useEffect } from "react";
import { compressImage } from "@/lib/compressImage";
import { ArrowLeft, Camera, X, Plus, ScanBarcode, Loader2, Sparkles } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { ptBR, enUS } from "date-fns/locale";
import { parseDay, toDay, formatDay } from "@/lib/dates";
import { CATEGORIES, categoryFromTags, categoryLabel, normalizeCategory } from "@/lib/categories";
import { useCurrency } from "@/lib/currency";
import { blobToBase64, errorMessage, invokeFunction, removePhoto as deletePhotoFile } from "@/lib/api";
import { useAiConsent } from "@/hooks/useAiConsent";
import { language, t } from "@/lib/i18n";
import { CalendarIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import BarcodeScanner from "@/components/BarcodeScanner";

const PAO_OPTIONS = ["3", "6", "9", "12", "18", "24", "36"];

const FREQUENCY_OPTIONS = ["Diária", "Semanal", "Ocasional"];

const FieldLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="label-overline block mb-2">{children}</p>
);

const AddProduct = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const currency = useCurrency();
  const { askConsent, consentDialog } = useAiConsent();
  const original = useRef<{ price: number; date: string; photo: string | null } | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [colorCodes, setColorCodes] = useState<string[]>([]);
  const [colorInput, setColorInput] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [weightGrams, setWeightGrams] = useState("");
  const [purchaseDate, setPurchaseDate] = useState<Date>(new Date());
  const [paoMonths, setPaoMonths] = useState("12");
  const [usageFrequency, setUsageFrequency] = useState("Ocasional");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [loadingProduct, setLoadingProduct] = useState(isEdit);

  useEffect(() => {
    if (!isEdit || !id) return;
    let cancelled = false;
    void (async () => {
      const [{ data, error }, colors] = await Promise.all([
        (supabase.from("products" as any) as any).select("*").eq("id", id).maybeSingle(),
        (supabase.from("product_color_codes" as any) as any).select("code").eq("product_id", id).order("created_at").order("id"),
      ]);
      if (cancelled) return;
      if (error || !data || colors.error) {
        // Antes a tela abria em branco e salvar apagaria os dados do produto.
        toast.error(error ? errorMessage(error) : t("Produto não encontrado."));
        navigate("/library", { replace: true });
        return;
      }
      setName(data.name ?? "");
      setBrand(data.brand ?? "");
      setCategory(normalizeCategory(data.category));
      setColorCodes((colors.data ?? []).map((c: any) => c.code));
      setPurchasePrice(data.purchase_price != null ? String(data.purchase_price) : "");
      setWeightGrams(data.weight_grams != null ? String(data.weight_grams) : "");
      if (data.purchase_date) setPurchaseDate(parseDay(data.purchase_date));
      setPaoMonths(data.pao_months ? String(data.pao_months) : "12");
      setUsageFrequency(FREQUENCY_OPTIONS.includes(data.usage_frequency) ? data.usage_frequency : "Ocasional");
      setNotes(data.notes ?? "");
      if (data.photo_url) {
        setExistingPhotoUrl(data.photo_url);
        setPhotoPreview(data.photo_url);
      }
      original.current = { price: Number(data.purchase_price), date: data.purchase_date, photo: data.photo_url };
      setLoadingProduct(false);
    })();
    return () => { cancelled = true; };
  }, [isEdit, id, navigate]);

  const addColorCode = () => {
    const trimmed = colorInput.trim();
    if (trimmed && !colorCodes.includes(trimmed)) {
      setColorCodes([...colorCodes, trimmed]);
      setColorInput("");
    }
  };

  const removeColorCode = (code: string) => {
    setColorCodes(colorCodes.filter((c) => c !== code));
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setPhoto(compressed);
      setPhotoPreview(URL.createObjectURL(compressed));
    } catch {
      toast.error(t("Não foi possível abrir esta foto. Tente uma imagem JPG ou PNG."));
    }
  };

  const removePhoto = () => {
    setPhoto(null);
    setPhotoPreview(null);
    setExistingPhotoUrl(null);
  };

  const handleIdentifyProduct = async () => {
    if (!photo && !existingPhotoUrl) return;
    if (!(await askConsent())) return;

    setIdentifying(true);
    try {
      const source = photo ?? new File([await (await fetch(existingPhotoUrl!)).blob()], "photo");
      const jpeg = await compressImage(source, { jpeg: true });
      const data = await invokeFunction<{ name?: string; brand?: string; category?: string; color_codes?: string[] }>(
        "identify-product", { imageBase64: await blobToBase64(jpeg) },
      );
      if (data?.name) setName(data.name.slice(0, 100));
      if (data?.brand) setBrand(data.brand.slice(0, 100));
      if (data?.category && (CATEGORIES as readonly string[]).includes(data.category)) setCategory(data.category);
      if (data?.color_codes?.length) setColorCodes([...new Set(data.color_codes.map((c) => c.trim()).filter(Boolean))]);
      toast.success(t("Produto identificado! Confira os dados. ✨"));
    } catch (err: any) {
      toast.error(err?.message || t("Não foi possível identificar o produto na imagem"));
    } finally {
      setIdentifying(false);
    }
  };

  const handleBarcodeDetected = async (barcode: string) => {
    setShowScanner(false);
    setLookingUp(true);
    try {
      const res = await fetch(
        `https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(barcode)}?fields=product_name,brands,categories_tags`,
        { signal: AbortSignal.timeout(12000) },
      );
      if (!res.ok && res.status !== 404) throw new Error(String(res.status));
      const data = await res.json();
      if (data.status === 1 && data.product) {
        const p = data.product;
        setName(p.product_name || "");
        setBrand(p.brands?.split(",")[0]?.trim() || "");
        setCategory(categoryFromTags(p.categories_tags));
        toast.success(t("Produto encontrado! Confira e complete os dados."));
      } else {
        toast.error(t("Produto não encontrado. Preencha manualmente."));
      }
    } catch {
      toast.error(t("Erro ao buscar produto. Preencha manualmente."));
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !brand.trim() || !category || !purchasePrice) {
      toast.error(t("Por favor preencha todos os campos obrigatórios"));
      return;
    }

    const price = Number(purchasePrice.replace(",", "."));
    const weight = weightGrams ? Number(weightGrams.replace(",", ".")) : null;
    if (!(price >= 0 && price < 1e8) || (weight !== null && !(weight >= 0 && weight < 1e8))) {
      toast.error(t("Confira o preço e o peso informados."));
      return;
    }
    // Código digitado mas sem tocar no "+": também entra.
    const colors = [...new Set([...colorCodes, colorInput.trim()].filter(Boolean))];

    setSaving(true);
    let uploaded: string | null = null;
    try {
      let photoUrl: string | null = existingPhotoUrl;
      if (photo) {
        const filePath = `${user.id}/${crypto.randomUUID()}.${photo.type === "image/webp" ? "webp" : "jpg"}`;
        const { error: uploadError } = await supabase.storage.from("product-photos").upload(filePath, photo, { contentType: photo.type });
        if (uploadError) throw uploadError;
        photoUrl = uploaded = supabase.storage.from("product-photos").getPublicUrl(filePath).data.publicUrl;
      }

      const day = toDay(purchaseDate);
      const payload = {
        name: name.trim(),
        brand: brand.trim(),
        category,
        color_codes: colors,
        purchase_price: price,
        weight_grams: weight,
        purchase_date: day,
        pao_months: parseInt(paoMonths),
        usage_frequency: usageFrequency,
        notes: notes.trim() || null,
        photo_url: photoUrl,
      };

      let productId = id;
      if (isEdit && id) {
        const { error } = await (supabase.from("products" as any) as any).update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await (supabase.from("products" as any) as any)
          .insert({ user_id: user.id, ...payload }).select("id").single();
        if (error) throw error;
        productId = data.id;
      }
      uploaded = null; // a foto já pertence ao produto

      const problems = [await syncColors(productId!, colors), await syncPurchase(productId!, price, day, colors[0] ?? null)];
      if (problems.some(Boolean)) toast.warning(t("Produto salvo, mas parte das cores ou do histórico não foi atualizada. Confira na tela do produto."));
      else toast.success(isEdit ? t("Produto atualizado! 💄") : t("Produto adicionado! 💄"));

      if (original.current?.photo && original.current.photo !== photoUrl) void deletePhotoFile(original.current.photo);
      navigate(isEdit ? `/product/${id}` : "/library", { replace: true });
    } catch (error) {
      if (uploaded) void deletePhotoFile(uploaded);
      toast.error(errorMessage(error, "Erro ao salvar produto"));
    } finally {
      setSaving(false);
    }
  };

  /** Grava as cores na tabela que a tela do produto e a biblioteca realmente leem. */
  const syncColors = async (productId: string, wanted: string[]) => {
    const table = () => supabase.from("product_color_codes" as any) as any;
    const { data: rows, error } = await table().select("id, code, is_current").eq("product_id", productId);
    if (error) return error;
    const removed = (rows as any[]).filter((r) => !wanted.includes(r.code));
    const added = wanted.filter((c) => !(rows as any[]).some((r) => r.code === c));
    if (removed.length) {
      const res = await table().delete().in("id", removed.map((r) => r.id));
      if (res.error) return res.error;
    }
    const kept = (rows as any[]).filter((r) => wanted.includes(r.code));
    const hasCurrent = kept.some((r) => r.is_current);
    if (added.length) {
      const res = await table().insert(added.map((code, i) => ({
        product_id: productId, user_id: user!.id, code, is_current: !hasCurrent && !kept.length && i === 0,
      })));
      if (res.error) return res.error;
    }
    if (!hasCurrent && kept.length) return (await table().update({ is_current: true }).eq("id", kept[0].id)).error;
    return null;
  };

  /** Mantém Finanças igual ao produto: cria a primeira compra ou corrige a que veio do cadastro. */
  const syncPurchase = async (productId: string, price: number, day: string, color: string | null) => {
    const table = () => supabase.from("purchase_history" as any) as any;
    if (!isEdit) {
      return (await table().insert({ user_id: user!.id, product_id: productId, price, purchase_date: day, color_code: color })).error;
    }
    const before = original.current;
    if (!before || (before.price === price && before.date === day)) return null;
    const { data, error } = await table().select("id").eq("product_id", productId)
      .eq("price", before.price).eq("purchase_date", before.date).order("created_at").limit(1);
    if (error || !data?.length) return error;
    return (await table().update({ price, purchase_date: day }).eq("id", data[0].id)).error;
  };

  const isValid = name.trim() && brand.trim() && category && purchasePrice;

  if (loadingProduct) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      {showScanner && (
        <BarcodeScanner onDetected={handleBarcodeDetected} onClose={() => setShowScanner(false)} />
      )}

      {consentDialog}
      <div className="min-h-dvh bg-background screen-enter">
        <header className="sticky top-0 z-40 glass-header " style={{ height: "calc(56px + var(--sat))", paddingTop: "var(--sat)" }}>
          <div className="flex items-center gap-3 max-w-lg mx-auto px-4 h-full">
            <button aria-label={t("Voltar")} onClick={() => navigate(-1)} className="w-11 h-11 -ml-2 flex items-center justify-center text-foreground">
              <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.5} />
            </button>
            <h1 className="font-display text-[18px] font-normal text-foreground">
              {isEdit ? t("Editar Produto") : t("Adicionar Produto")}
            </h1>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="max-w-lg mx-auto px-6 pt-6 pb-nav animate-fade-in">
          <div className="space-y-6">
            {/* Photo Upload */}
            <div>
            <FieldLabel>{t("Foto")}</FieldLabel>
              <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} className="hidden" />
              <input ref={galleryInputRef} type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
              {photoPreview ? (
                <div className="flex items-end gap-3">
                  <div className="relative max-w-[160px] rounded-xl overflow-hidden border border-border">
                    <img src={photoPreview} alt={t("Foto")} className="w-full h-auto block" />
                    <button
                      type="button"
                      onClick={removePhoto}
                      aria-label={t("Remover foto")}
                      className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-foreground/80 flex items-center justify-center"
                    >
                      <X className="w-3 h-3 text-btn-dark-fg" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleIdentifyProduct}
                    disabled={identifying}
                    className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-primary/10 text-primary font-body text-[13px] font-medium hover:bg-primary/20 transition-colors disabled:opacity-50"
                  >
                    {identifying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {identifying ? t("Identificando…") : t("Identificar com IA")}
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex-1 h-28 rounded-xl border border-dashed border-border flex flex-col items-center justify-center gap-1.5 text-muted-foreground hover:border-foreground/30 transition-colors"
                  >
                    <Camera className="w-6 h-6" strokeWidth={1.5} />
                    <span className="font-body text-[10px] uppercase tracking-[0.08em]">{t("Câmera")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex-1 h-28 rounded-xl border border-dashed border-border flex flex-col items-center justify-center gap-1.5 text-muted-foreground hover:border-foreground/30 transition-colors"
                  >
                    <Plus className="w-6 h-6" strokeWidth={1.5} />
                    <span className="font-body text-[10px] uppercase tracking-[0.08em]">{t("Galeria")}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Name + barcode */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <FieldLabel>{t("Nome do Produto *")}</FieldLabel>
                <button
                  type="button"
                  onClick={() => setShowScanner(true)}
                  className="flex items-center gap-1.5 font-body text-[12px] text-muted-foreground"
                  disabled={lookingUp}
                >
                  {lookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanBarcode className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  {lookingUp ? t("Buscando…") : t("Escanear")}
                </button>
              </div>
              <Input
                id="name"
                placeholder={t("ex: Ruby Woo")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={100}
              />
            </div>

            {/* Brand */}
            <div>
              <FieldLabel>{t("Marca *")}</FieldLabel>
              <Input
                id="brand"
                placeholder={t("ex: MAC Cosmetics")}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                required
                maxLength={100}
              />
            </div>

            {/* Category */}
            <div>
              <FieldLabel>{t("Categoria *")}</FieldLabel>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="h-[52px] font-body text-[15px] rounded-md border-border bg-card focus:ring-0 focus:border-primary">
                  <SelectValue placeholder={t("Selecionar categoria")} />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat} className="font-body">{categoryLabel(cat)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Color Codes */}
            <div>
              <FieldLabel>{t("Códigos de Cor")}</FieldLabel>
              <div className="flex gap-2">
                <Input
                  placeholder={t("ex: #C41E3A ou Red 01")}
                  value={colorInput}
                  onChange={(e) => setColorInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addColorCode(); } }}
                  className="flex-1"
                  maxLength={50}
                />
                <button
                  type="button"
                  onClick={addColorCode}
                  className="h-[52px] w-[52px] shrink-0 rounded-md border border-border bg-card flex items-center justify-center text-foreground hover:bg-muted transition-colors"
                >
                  <Plus className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              {colorCodes.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {colorCodes.map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-sm bg-muted font-body text-[12px] text-foreground"
                    >
                      {code}
                      <button type="button" aria-label={t("Remover")} className="p-1.5 -mr-1.5" onClick={() => removeColorCode(code)}>
                        <X className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Price & Weight */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>{t("Preço ({currency}) *", { currency })}</FieldLabel>
                <Input
                  id="price"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0,00"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  required
                />
              </div>
              <div>
                <FieldLabel>{t("Peso (g)")}</FieldLabel>
                <Input
                  id="weight"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder={t("Opcional")}
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                />
              </div>
            </div>

            {/* Purchase Date */}
            <div>
              <FieldLabel>{t("Data de Compra")}</FieldLabel>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "w-full h-[52px] flex items-center px-3 rounded-md border border-border bg-card font-body text-[15px] text-left",
                      !purchaseDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                    {purchaseDate ? formatDay(purchaseDate, { day: "2-digit", month: "2-digit", year: "numeric" }) : t("Escolher data")}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    locale={language === "pt" ? ptBR : enUS}
                    defaultMonth={purchaseDate}
                    selected={purchaseDate}
                    onSelect={(d) => d && setPurchaseDate(d)}
                    disabled={(date) => date > new Date()}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* PAO */}
            <div>
              <FieldLabel>{t("Validade após abertura (PAO)")}</FieldLabel>
              <Select value={paoMonths} onValueChange={setPaoMonths}>
                <SelectTrigger className="h-[52px] font-body text-[15px] rounded-md border-border bg-card focus:ring-0 focus:border-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(PAO_OPTIONS.includes(paoMonths) ? PAO_OPTIONS : [paoMonths, ...PAO_OPTIONS]).map((m) => (
                    <SelectItem key={m} value={m} className="font-body">{t("{n} meses", { n: m })}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Usage Frequency */}
            <div>
              <FieldLabel>{t("Frequência de Uso")}</FieldLabel>
              <Select value={usageFrequency} onValueChange={setUsageFrequency}>
                <SelectTrigger className="h-[52px] font-body text-[15px] rounded-md border-border bg-card focus:ring-0 focus:border-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCY_OPTIONS.map((freq) => (
                    <SelectItem key={freq} value={freq} className="font-body">{t(freq)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div>
              <FieldLabel>{t("Notas")}</FieldLabel>
              <Textarea
                id="notes"
                placeholder={t("Observações sobre este produto...")}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                maxLength={500}
                className="font-body text-[15px] rounded-md border-border bg-card focus-visible:border-primary focus-visible:ring-0 resize-none"
              />
            </div>

            <Button type="submit" className="w-full mt-2" disabled={!isValid || saving}>
              {saving ? t("Salvando...") : isEdit ? t("Salvar Alterações") : t("Salvar Produto")}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
};

export default AddProduct;
