import { useEffect, useRef, useState } from "react";
import ShimmerImage from "@/components/ShimmerImage";
import { compressImage } from "@/lib/compressImage";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Camera, Globe, Lock, X, Check, ChevronDown, ChevronUp, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { errorMessage, removePhoto } from "@/lib/api";
import { t, tn } from "@/lib/i18n";

interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  photo_url: string | null;
}

const PREDEFINED_LAYERS = [
  { order: 1, name: "Skincare", icon: "🧴" },
  { order: 2, name: "Primer", icon: "🫧" },
  { order: 3, name: "Base/Foundation", icon: "🎨" },
  { order: 4, name: "Concealer", icon: "🔴" },
  { order: 5, name: "Setting Powder", icon: "🌸" },
  { order: 6, name: "Contour/Blush/Highlighter", icon: "🌟" },
  { order: 7, name: "Eyes", icon: "👁️" },
  { order: 8, name: "Lips", icon: "👄" },
  { order: 9, name: "Setting Spray", icon: "💧" },
];

interface LayerState {
  product_ids: string[];
  note: string;
  expanded: boolean;
}

const defaultLayers = (): Record<number, LayerState> =>
  Object.fromEntries(PREDEFINED_LAYERS.map((l) => [l.order, { product_ids: [], note: "", expanded: false }]));

const SetForm = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const photoRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [occasion, setOccasion] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingSet, setLoadingSet] = useState(isEdit);
  const savedPhoto = useRef<string | null>(null);

  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [productSearch, setProductSearch] = useState("");

  const [layers, setLayers] = useState<Record<number, LayerState>>(defaultLayers);
  const [layersSectionOpen, setLayersSectionOpen] = useState(!isEdit);
  const [linkingLayer, setLinkingLayer] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    (supabase.from("products" as any) as any)
      .select("id, name, brand, category, photo_url")
      .eq("user_id", user.id)
      .order("name")
      .then(({ data }: any) => setMyProducts(data ?? []));

    if (!isEdit || !id) return;
    let cancelled = false;
    void (async () => {
      const [setRes, productsRes, layersRes] = await Promise.all([
        (supabase.from("sets" as any) as any).select("name, occasion, photo_url, is_public").eq("id", id).eq("user_id", user.id).maybeSingle(),
        (supabase.from("set_products" as any) as any).select("product_id").eq("set_id", id),
        (supabase.from("set_layers" as any) as any).select("*").eq("set_id", id),
      ]);
      if (cancelled) return;
      const error = setRes.error ?? productsRes.error ?? layersRes.error;
      if (error || !setRes.data) {
        // Sem todos os dados, salvar apagaria os produtos do SET.
        toast({ title: error ? errorMessage(error) : t("SET não encontrado"), variant: "destructive" });
        navigate("/sets", { replace: true });
        return;
      }
      setName(setRes.data.name);
      setOccasion(setRes.data.occasion ?? "");
      setIsPublic(setRes.data.is_public);
      setPhotoUrl(setRes.data.photo_url);
      savedPhoto.current = setRes.data.photo_url;
      const ids = new Set<string>(productsRes.data.map((r: any) => r.product_id));
      setSelectedIds(ids);
      if (layersRes.data.length > 0) {
        setLayersSectionOpen(true);
        setLayers((prev) => {
          const next = { ...prev };
          layersRes.data.forEach((row: any) => {
            // Ignora produtos que já foram excluídos da biblioteca.
            const product_ids = (row.product_ids ?? []).filter((p: string) => ids.has(p));
            next[row.layer_order] = { product_ids, note: row.note ?? "", expanded: product_ids.length > 0 || !!row.note };
          });
          return next;
        });
      }
      setLoadingSet(false);
    })();
    return () => { cancelled = true; };
  }, [user, id, isEdit, navigate, toast]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    e.target.value = "";
    setUploadingPhoto(true);
    try {
      const compressed = await compressImage(file);
      const path = `sets/${user.id}/${crypto.randomUUID()}.${compressed.type === "image/webp" ? "webp" : "jpg"}`;
      const { error } = await supabase.storage.from("product-photos").upload(path, compressed, { contentType: compressed.type });
      if (error) throw error;
      setPhotoUrl(supabase.storage.from("product-photos").getPublicUrl(path).data.publicUrl);
    } catch {
      toast({ title: t("Erro ao subir foto"), variant: "destructive" });
    }
    setUploadingPhoto(false);
  };

  const toggleProduct = (pid: string) => {
    const removing = selectedIds.has(pid);
    const next = new Set(selectedIds);
    if (removing) next.delete(pid); else next.add(pid);
    setSelectedIds(next);
    if (removing) {
      setLayers((prev) => Object.fromEntries(
        Object.entries(prev).map(([order, l]) => [order, { ...l, product_ids: l.product_ids.filter((x) => x !== pid) }]),
      ));
    }
  };

  const updateLayerNote = (order: number, note: string) => {
    setLayers((prev) => ({ ...prev, [order]: { ...prev[order], note: note.slice(0, 200) } }));
  };

  const toggleLayerExpanded = (order: number) => {
    setLayers((prev) => ({ ...prev, [order]: { ...prev[order], expanded: !prev[order].expanded } }));
  };

  const toggleLayerProduct = (layerOrder: number, pid: string) => {
    setLayers((prev) => {
      const current = prev[layerOrder].product_ids;
      const next = current.includes(pid) ? current.filter((x) => x !== pid) : [...current, pid];
      return { ...prev, [layerOrder]: { ...prev[layerOrder], product_ids: next } };
    });
  };

  const handleSave = async () => {
    if (!name.trim() || !user || saving || uploadingPhoto) return;
    setSaving(true);
    const sets = () => supabase.from("sets" as any) as any;
    const links = () => supabase.from("set_products" as any) as any;
    const layerTable = () => supabase.from("set_layers" as any) as any;
    const must = (res: any) => { if (res.error) throw res.error; return res.data; };
    const payload = { name: name.trim(), occasion: occasion.trim() || null, photo_url: photoUrl, is_public: isPublic };
    let createdId: string | null = null;

    try {
      let setId = id;
      if (isEdit) must(await sets().update(payload).eq("id", id));
      else setId = createdId = must(await sets().insert({ user_id: user.id, ...payload }).select("id").single()).id;

      // Só mexe no que mudou, e inclui antes de remover: uma queda de rede não esvazia o SET.
      const current: string[] = must(await links().select("product_id").eq("set_id", setId)).map((r: any) => r.product_id);
      const added = [...selectedIds].filter((p) => !current.includes(p));
      const removed = current.filter((p) => !selectedIds.has(p));
      if (added.length) must(await links().insert(added.map((product_id) => ({ set_id: setId, product_id, user_id: user.id }))));
      if (removed.length) must(await links().delete().eq("set_id", setId).in("product_id", removed));

      const rows = PREDEFINED_LAYERS.map(({ order, name: layer_name, icon }) => ({
        set_id: setId, layer_order: order, layer_name, layer_icon: icon,
        product_ids: layers[order].product_ids, note: layers[order].note.trim() || null,
      }));
      const filled = rows.filter((r) => r.product_ids.length > 0 || r.note);
      const empty = rows.filter((r) => !filled.includes(r)).map((r) => r.layer_order);
      if (filled.length) must(await layerTable().upsert(filled, { onConflict: "set_id,layer_order" }));
      if (isEdit && empty.length) must(await layerTable().delete().eq("set_id", setId).in("layer_order", empty));

      if (savedPhoto.current && savedPhoto.current !== photoUrl) void removePhoto(savedPhoto.current);
      toast({ title: isEdit ? t("Set atualizado!") : t("Set criado!") });
      navigate("/sets", { replace: true });
    } catch (error) {
      // Desfaz um SET criado pela metade, para a nova tentativa não duplicar.
      if (createdId) await sets().delete().eq("id", createdId);
      toast({ title: errorMessage(error, "Não foi possível salvar o SET. Tente novamente."), variant: "destructive" });
      setSaving(false);
    }
  };

  const filtered = myProducts.filter(
    (p) =>
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.brand.toLowerCase().includes(productSearch.toLowerCase())
  );

  const linkableProducts = myProducts.filter((p) => selectedIds.has(p.id));
  const linkingLayerObj = linkingLayer !== null ? PREDEFINED_LAYERS.find((l) => l.order === linkingLayer) : null;

  const filledLayersCount = PREDEFINED_LAYERS.filter(
    (l) => layers[l.order].product_ids.length > 0 || layers[l.order].note.trim().length > 0
  ).length;

  return (
    <div className="min-h-dvh bg-background" style={{ paddingBottom: "calc(5rem + var(--sab) + 60px)" }}>
      <header className="sticky top-0 z-40 glass-header " style={{ height: "calc(56px + var(--sat))", paddingTop: "var(--sat)" }}>
        <div className="flex items-center justify-between max-w-lg mx-auto px-4 h-full">
          <button aria-label={t("Voltar")} onClick={() => navigate("/sets")} className="w-11 h-11 -ml-2 flex items-center justify-center text-foreground">
            <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.5} />
          </button>
          <h1 className="font-display text-[18px] font-normal text-foreground">
            {isEdit ? t("Editar set") : t("Novo set")}
          </h1>
          <Button
            size="sm"
            className="h-8 px-4 text-[12px]"
            onClick={handleSave}
            disabled={!name.trim() || saving || uploadingPhoto || loadingSet}
          >
            {saving ? t("Salvando…") : t("Salvar")}
          </Button>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-6 pt-6 space-y-5">
        {/* Photo */}
        <div className="flex justify-center">
          <div
            className="w-36 h-36 rounded-xl bg-muted flex items-center justify-center cursor-pointer overflow-hidden relative border border-border"
            onClick={() => photoRef.current?.click()}
          >
            {photoUrl ? (
              <ShimmerImage src={photoUrl} alt={t("Foto")} className="w-full h-full object-contain" />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Camera className="w-7 h-7" strokeWidth={1.5} />
                <span className="font-body text-[11px] text-center">{uploadingPhoto ? t("Enviando…") : t("Adicionar foto")}</span>
              </div>
            )}
            {photoUrl && (
              <button
                aria-label={t("Remover foto")}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-background/90 flex items-center justify-center"
                onClick={(e) => { e.stopPropagation(); setPhotoUrl(null); }}
              >
                <X className="w-3 h-3 text-foreground" />
              </button>
            )}
          </div>
        </div>
        <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />

        {/* Name */}
        <div>
          <label className="label-overline block mb-2">{t("Nome do set *")}</label>
          <Input
            placeholder={t("ex: Look de verão para date")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
          />
        </div>

        {/* Occasion */}
        <div>
          <label className="label-overline block mb-2">{t("Ocasião")}</label>
          <Input
            placeholder={t("ex: Date, Trabalho, Festival…")}
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            maxLength={60}
          />
        </div>

        {/* Visibility toggle */}
        <div
          role="switch"
          aria-checked={isPublic}
          aria-label={t("Público")}
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setIsPublic((v) => !v); } }}
          className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 cursor-pointer select-none"
          style={{ boxShadow: "0 1px 3px rgba(26,23,20,0.06)" }}
          onClick={() => setIsPublic((v) => !v)}
        >
          <div className="flex items-center gap-3">
            {isPublic ? (
              <Globe className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
            ) : (
              <Lock className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
            )}
            <div>
              <p className="font-body font-medium text-[13px] text-foreground">{isPublic ? t("Público") : t("Privado")}</p>
              <p className="font-body font-light text-[11px] text-muted-foreground">
                {isPublic ? t("Aparece em Descobrir e para quem tiver o link") : t("Apenas você pode ver este set")}
              </p>
            </div>
          </div>
          <div
            className="w-10 h-6 rounded-full relative transition-colors"
            style={{ backgroundColor: isPublic ? "hsl(var(--foreground))" : "hsl(var(--muted))" }}
          >
            <div
              className="absolute top-1 w-4 h-4 rounded-full bg-card transition-transform"
              style={{ transform: isPublic ? "translateX(20px)" : "translateX(4px)" }}
            />
          </div>
        </div>

        {/* Product picker */}
        <div>
          <p className="font-display text-[16px] font-normal text-foreground mb-3">
            {t("Produtos")}{" "}<span className="font-body font-light text-[13px] text-muted-foreground">({tn(selectedIds.size, "{n} selecionado", "{n} selecionados")})</span>
          </p>
          <input
            placeholder={t("Buscar produtos…")}
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            className="w-full h-[44px] px-3 rounded-md border border-border bg-card font-body text-[14px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary transition-colors mb-2"
          />
          <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(26,23,20,0.06)" }}>
            {filtered.length === 0 && (
              <p className="font-body font-light text-[13px] text-muted-foreground px-4 py-4">{t("Nenhum produto encontrado.")}</p>
            )}
            {filtered.map((p) => {
              const selected = selectedIds.has(p.id);
              return (
                <button
                  key={p.id}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/40 transition-colors"
                  onClick={() => toggleProduct(p.id)}
                >
                  <div
                    className="w-5 h-5 rounded-sm border-2 flex items-center justify-center shrink-0 transition-colors"
                    style={{
                      backgroundColor: selected ? "hsl(var(--foreground))" : "transparent",
                      borderColor: selected ? "hsl(var(--foreground))" : "hsl(var(--border))",
                    }}
                  >
                    {selected && <Check className="w-3 h-3 text-btn-dark-fg" />}
                  </div>
                  {p.photo_url ? (
                    <div className="w-9 h-9 rounded-[8px] overflow-hidden shrink-0 relative">
                      <ShimmerImage src={p.photo_url} alt={p.name} className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-[8px] bg-muted shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-body font-medium text-[13px] text-foreground truncate">{p.name}</p>
                    <p className="font-body font-light text-[11px] text-muted-foreground uppercase tracking-[0.06em] truncate">{p.brand}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── CAMADAS (collapsible) ── */}
        <div>
          {/* Toggle button */}
          <button
            className="w-full flex items-start justify-between py-2"
            onClick={() => setLayersSectionOpen((v) => !v)}
          >
            <div className="flex flex-col items-start gap-0.5 text-left">
              <span className="font-body font-medium text-[14px] text-foreground">
                {t("Camadas")}{" "}
                <span className="font-normal text-[13px] text-muted-foreground">{t("(opcional)")}</span>
                {!layersSectionOpen && filledLayersCount > 0 && (
                  <span className="font-normal text-[12px] text-primary ml-1.5">
                    · {tn(filledLayersCount, "{n} adicionada", "{n} adicionadas")}
                  </span>
                )}
              </span>
              <span className="font-body font-light text-[12px] italic text-muted-foreground">
                {t("Registre e documente sua técnica")}
              </span>
            </div>
            <ChevronDown
              className="w-4 h-4 mt-1 shrink-0 text-muted-foreground transition-transform"
              strokeWidth={1.5}
              style={{
                transform: layersSectionOpen ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.2s",
              }}
            />
          </button>

          {/* Expanded section */}
          {layersSectionOpen && (
            <div className="mt-3">

              <div
                className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border"
                style={{ boxShadow: "0 1px 3px rgba(26,23,20,0.06)" }}
              >
                {PREDEFINED_LAYERS.map((layer) => {
                  const state = layers[layer.order];
                  const isFilled = state.product_ids.length > 0 || state.note.trim().length > 0;

                  return (
                    <div
                      key={layer.order}
                      style={{
                        opacity: isFilled ? 1 : 0.5,
                        borderLeft: isFilled ? "2px solid #C9A96E" : "2px solid transparent",
                        transition: "opacity 0.2s, border-color 0.2s",
                      }}
                    >
                      {/* Row header */}
                      <button
                        className="w-full flex items-center gap-3 px-6 text-left hover:bg-muted/30 transition-colors"
                        style={{ minHeight: "56px" }}
                        onClick={() => toggleLayerExpanded(layer.order)}
                      >
                        <span className="text-[18px] leading-none shrink-0">{layer.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="font-body font-medium text-[13px] text-foreground">{t(layer.name)}</p>
                          {state.product_ids.length > 0 && (
                            <p className="font-body font-light text-[11px] text-muted-foreground">
                              {tn(state.product_ids.length, "{n} produto", "{n} produtos")}
                              {state.note.trim() && ` · ${t("nota")}`}
                            </p>
                          )}
                        </div>
                        {state.expanded ? (
                          <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
                        )}
                      </button>

                      {/* Expanded content */}
                      {state.expanded && (
                        <div className="px-6 pb-4 space-y-3">
                          {/* Selected product chips */}
                          {state.product_ids.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {state.product_ids.map((pid) => {
                                const prod = myProducts.find((p) => p.id === pid);
                                if (!prod) return null;
                                return (
                                  <div key={pid} className="flex items-center gap-1.5 bg-muted rounded-full px-3 py-1">
                                    {prod.photo_url && (
                                      <div className="w-4 h-4 rounded-full overflow-hidden relative">
                                        <ShimmerImage src={prod.photo_url} alt="" className="w-full h-full object-cover" />
                                      </div>
                                    )}
                                    <span className="font-body text-[11px] text-foreground">{prod.name}</span>
                                    <button
                                      onClick={() => toggleLayerProduct(layer.order, pid)}
                                      className="text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Link product button */}
                          <button
                            className="flex items-center gap-2 font-body text-[12px] text-muted-foreground hover:text-foreground transition-colors"
                            onClick={() => setLinkingLayer(layer.order)}
                            disabled={selectedIds.size === 0}
                          >
                            <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            {state.product_ids.length > 0 ? t("Editar produtos") : t("Vincular produto")}
                            {selectedIds.size === 0 && (
                              <span className="text-muted-foreground/50 ml-1">{t("(selecione produtos acima)")}</span>
                            )}
                          </button>

                          {/* Note field */}
                          <input
                            type="text"
                            maxLength={200}
                            placeholder={t("Adicione uma dica ou técnica...")}
                            value={state.note}
                            onChange={(e) => updateLayerNote(layer.order, e.target.value)}
                            className="w-full h-[38px] px-3 rounded-md border border-border bg-background font-body text-[13px] text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom sheet: link products to layer */}
      {linkingLayer !== null && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div data-overlay className="absolute inset-0 bg-foreground/20" onClick={() => setLinkingLayer(null)} />
          <div className="relative bg-background rounded-t-2xl flex flex-col" style={{ boxShadow: "0 -4px 20px rgba(26,23,20,0.12)", maxHeight: "calc(70vh - var(--sab))" }}>
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-border" />
            </div>
            <div className="flex items-center justify-between px-6 py-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="text-[20px]">{linkingLayerObj?.icon}</span>
                <p className="font-body font-medium text-[14px] text-foreground">{linkingLayerObj && t(linkingLayerObj.name)}</p>
              </div>
              <button onClick={() => setLinkingLayer(null)} className="w-7 h-7 flex items-center justify-center text-muted-foreground">
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 divide-y divide-border">
              {linkableProducts.length === 0 && (
                <p className="font-body font-light text-[13px] text-muted-foreground px-6 py-6 text-center">
                  {t("Selecione produtos no set primeiro.")}
                </p>
              )}
              {linkableProducts.map((p) => {
                const selected = layers[linkingLayer].product_ids.includes(p.id);
                return (
                  <button
                    key={p.id}
                    className="w-full flex items-center gap-3 px-6 py-3 hover:bg-muted/30 transition-colors text-left"
                    onClick={() => toggleLayerProduct(linkingLayer, p.id)}
                  >
                    <div
                      className="w-5 h-5 rounded-sm border-2 flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        backgroundColor: selected ? "hsl(var(--foreground))" : "transparent",
                        borderColor: selected ? "hsl(var(--foreground))" : "hsl(var(--border))",
                      }}
                    >
                      {selected && <Check className="w-3 h-3 text-btn-dark-fg" />}
                    </div>
                    {p.photo_url ? (
                      <div className="w-9 h-9 rounded-[8px] overflow-hidden shrink-0 relative">
                        <ShimmerImage src={p.photo_url} alt={p.name} className="w-full h-full object-contain" />
                      </div>
                    ) : (
                      <div className="w-9 h-9 rounded-[8px] bg-muted shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-body font-medium text-[13px] text-foreground truncate">{p.name}</p>
                      <p className="font-body font-light text-[11px] text-muted-foreground uppercase tracking-[0.06em] truncate">{p.brand}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="px-6 pt-4 border-t border-border" style={{ paddingBottom: "calc(1rem + var(--sab) + 60px)" }}>
              <Button className="w-full" onClick={() => setLinkingLayer(null)}>
                {t("Confirmar")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SetForm;
