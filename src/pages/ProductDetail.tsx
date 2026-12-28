import { useEffect, useState, useRef } from "react";
import ShimmerImage from "@/components/ShimmerImage";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Heart, Pencil, Trash2, Calendar, DollarSign,
  Clock, Repeat, Weight, StickyNote, Plus, Check, X, Star,
  ShoppingBag, Store, ChevronDown, ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { formatMoney as formatCurrency, useCurrency } from "@/lib/currency";
import { formatDay, toDay } from "@/lib/dates";
import { categoryIcon, categoryLabel } from "@/lib/categories";
import { errorMessage, removePhoto } from "@/lib/api";
import { t } from "@/lib/i18n";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import SkeletonProductDetail from "@/components/SkeletonProductDetail";

interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  purchase_price: number;
  weight_grams: number | null;
  purchase_date: string;
  pao_months: number;
  usage_frequency: string;
  notes: string | null;
  photo_url: string | null;
  is_favorite: boolean;
}

interface ColorCode {
  id: string;
  code: string;
  note: string | null;
  is_current: boolean;
}

interface PurchaseRecord {
  id: string;
  price: number;
  color_code: string | null;
  purchase_date: string;
  store: string | null;
  notes: string | null;
  created_at: string;
}

const isValidColor = (c: string) => {
  if (!c) return false;
  const s = new Option().style;
  s.color = c;
  return s.color !== "";
};

const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  useCurrency();
  const fail = (error: unknown, title = "Erro") => toast({ title: t(title), description: errorMessage(error), variant: "destructive" });

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  // Color codes state
  const [colorCodes, setColorCodes] = useState<ColorCode[]>([]);
  const [addingColor, setAddingColor] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newNote, setNewNote] = useState("");
  const [savingColor, setSavingColor] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteValue, setEditingNoteValue] = useState("");
  const newCodeRef = useRef<HTMLInputElement>(null);

  // Purchase history state
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [addingPurchase, setAddingPurchase] = useState(false);
  const [savingPurchase, setSavingPurchase] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({
    price: "",
    color_code: "",
    purchase_date: toDay(),
    store: "",
    notes: "",
  });
  const [showAllPurchases, setShowAllPurchases] = useState(false);

  useEffect(() => {
    if (!id) return;
    const fetchAll = async () => {
      const [productRes, colorsRes, purchasesRes] = await Promise.all([
        (supabase.from("products" as any) as any).select("*").eq("id", id).maybeSingle(),
        (supabase.from("product_color_codes" as any) as any)
          .select("id, code, note, is_current")
          .eq("product_id", id)
          .order("created_at", { ascending: true }),
        (supabase.from("purchase_history" as any) as any)
          .select("id, price, color_code, purchase_date, store, notes, created_at")
          .eq("product_id", id)
          .order("purchase_date", { ascending: false }).order("created_at", { ascending: false }),
      ]);
      if (productRes.error) toast({ title: errorMessage(productRes.error), variant: "destructive" });
      if (!productRes.error && productRes.data) setProduct(productRes.data);
      if (!colorsRes.error && colorsRes.data) setColorCodes(colorsRes.data);
      if (!purchasesRes.error && purchasesRes.data) setPurchases(purchasesRes.data);
      setLoading(false);
    };
    fetchAll();
  }, [id, toast]);

  useEffect(() => {
    if (addingColor) newCodeRef.current?.focus();
  }, [addingColor]);

  const toggleFavorite = async () => {
    if (!product) return;
    // Optimistic update
    const prev = product.is_favorite;
    setProduct((p) => p ? { ...p, is_favorite: !p.is_favorite } : p);
    const { error } = await (supabase.from("products" as any) as any)
      .update({ is_favorite: !prev })
      .eq("id", product.id);
    if (error) { setProduct((p) => p ? { ...p, is_favorite: prev } : p); fail(error); }
  };

  const handleDelete = async () => {
    if (!product) return;
    const { error } = await (supabase.from("products" as any) as any)
      .delete().eq("id", product.id);
    if (error) {
      toast({ title: t("Erro"), description: t("Não foi possível excluir o produto."), variant: "destructive" });
    } else {
      void removePhoto(product.photo_url);
      toast({ title: t("Produto excluído") });
      navigate("/library");
    }
  };

  // ── Color code actions ──

  const handleAddColor = async () => {
    if (!newCode.trim() || !user || !id) return;
    setSavingColor(true);
    const { data, error } = await (supabase.from("product_color_codes" as any) as any)
      .insert({
        product_id: id,
        user_id: user.id,
        code: newCode.trim(),
        note: newNote.trim() || null,
        is_current: colorCodes.length === 0,
      })
      .select("id, code, note, is_current")
      .single();
    if (!error && data) {
      setColorCodes((prev) => [...prev, data]);
      setNewCode("");
      setNewNote("");
      setAddingColor(false);
    } else {
      toast({ title: t("Erro"), description: t("Não foi possível adicionar código de cor."), variant: "destructive" });
    }
    setSavingColor(false);
  };

  const handleSetCurrent = async (ccId: string) => {
    if (!id) return;
    const on = await (supabase.from("product_color_codes" as any) as any)
      .update({ is_current: true }).eq("id", ccId);
    const off = on.error ? on : await (supabase.from("product_color_codes" as any) as any)
      .update({ is_current: false }).eq("product_id", id).neq("id", ccId);
    if (off.error) { fail(off.error); return; }
    setColorCodes((prev) => prev.map((c) => ({ ...c, is_current: c.id === ccId })));
  };

  const handleDeleteColor = async (ccId: string) => {
    const { error } = await (supabase.from("product_color_codes" as any) as any)
      .delete().eq("id", ccId);
    if (!error) {
      const remaining = colorCodes.filter((c) => c.id !== ccId).map((c) => ({ ...c }));
      const wasCurrent = colorCodes.find((c) => c.id === ccId)?.is_current;
      if (wasCurrent && remaining.length > 0) {
        await (supabase.from("product_color_codes" as any) as any)
          .update({ is_current: true }).eq("id", remaining[0].id);
        remaining[0].is_current = true;
      }
      setColorCodes(remaining);
    } else fail(error);
  };

  const handleSaveNote = async (ccId: string) => {
    const { error } = await (supabase.from("product_color_codes" as any) as any)
      .update({ note: editingNoteValue.trim() || null }).eq("id", ccId);
    if (error) { fail(error); return; }
    setColorCodes((prev) =>
      prev.map((c) => c.id === ccId ? { ...c, note: editingNoteValue.trim() || null } : c)
    );
    setEditingNoteId(null);
  };

  // ── Purchase history actions ──

  const handleAddPurchase = async () => {
    if (!purchaseForm.price || !purchaseForm.purchase_date || !user || !id) return;
    const priceNum = parseFloat(purchaseForm.price.replace(",", "."));
    if (isNaN(priceNum) || priceNum < 0) {
      toast({ title: t("Preço inválido"), variant: "destructive" });
      return;
    }
    setSavingPurchase(true);
    const { data, error } = await (supabase.from("purchase_history" as any) as any)
      .insert({
        product_id: id,
        user_id: user.id,
        price: priceNum,
        color_code: purchaseForm.color_code.trim() || null,
        purchase_date: purchaseForm.purchase_date,
        store: purchaseForm.store.trim() || null,
        notes: purchaseForm.notes.trim() || null,
      })
      .select("id, price, color_code, purchase_date, store, notes, created_at")
      .single();
    if (!error && data) {
      setPurchases((prev) => [data, ...prev].sort((a, b) => b.purchase_date.localeCompare(a.purchase_date)));
      setPurchaseForm({
        price: "",
        color_code: "",
        purchase_date: toDay(),
        store: "",
        notes: "",
      });
      setAddingPurchase(false);
      toast({ title: t("Compra registrada!") });
    } else {
      toast({ title: t("Erro"), description: t("Não foi possível salvar a compra."), variant: "destructive" });
    }
    setSavingPurchase(false);
  };

  const handleDeletePurchase = async (pId: string) => {
    const { error } = await (supabase.from("purchase_history" as any) as any)
      .delete().eq("id", pId);
    if (error) fail(error);
    else setPurchases((prev) => prev.filter((p) => p.id !== pId));
  };

  // Price trend helper
  const getPriceTrend = (idx: number): React.ReactNode => {
    if (idx >= purchases.length - 1) return null; // oldest purchase, no comparison
    const current = purchases[idx].price;
    const previous = purchases[idx + 1].price;
    const diff = current - previous;
    if (Math.abs(diff) < 0.01) return null;
    const sign = diff > 0 ? "↑" : "↓";
    const color = diff > 0 ? "text-destructive" : "text-green-600 dark:text-green-400";
    return (
      <span className={`text-xs font-medium ${color}`}>
        {sign} {t(diff > 0 ? "{value} mais caro que na última vez" : "{value} mais barato que na última vez", { value: formatCurrency(Math.abs(diff)) })}
      </span>
    );
  };

  // ──────────────────────────────────────────────────────────────────────────

  if (loading) {
    return <SkeletonProductDetail />;
  }

  if (!product) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">{t("Produto não encontrado.")}</p>
          <Button onClick={() => navigate("/library", { replace: true })}>{t("Voltar para a biblioteca")}</Button>
        </div>
      </div>
    );
  }

  const Icon = categoryIcon(product.category);

  const InfoRow = ({
    icon: RowIcon,
    label,
    value,
  }: {
    icon: React.ElementType;
    label: string;
    value: React.ReactNode;
  }) => (
    <div className="flex items-start gap-3 py-3 border-b border-border last:border-0">
      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <RowIcon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground mt-0.5">{value}</p>
      </div>
    </div>
  );

  const visiblePurchases = showAllPurchases ? purchases : purchases.slice(0, 3);

  return (
    <div className="min-h-dvh bg-background screen-enter" style={{ paddingBottom: "calc(5rem + var(--sab) + 60px)" }}>
      {/* Header */}
      <header className="sticky top-0 z-40 glass-header safe-top">
        <div className="flex items-center justify-between max-w-lg mx-auto px-4 h-14">
          <Button variant="ghost" size="icon" aria-label={t("Voltar")} onClick={() => navigate("/library")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={t("Favoritar")} aria-pressed={product.is_favorite} onClick={toggleFavorite}>
              <Heart
                className={`w-5 h-5 transition-colors ${
                  product.is_favorite ? "fill-primary text-primary" : "text-muted-foreground"
                }`}
              />
            </Button>
            <Button variant="ghost" size="icon" aria-label={t("Editar")} onClick={() => navigate(`/edit-product/${product.id}`)}>
              <Pencil className="w-5 h-5 text-muted-foreground" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("Excluir produto")}>
                  <Trash2 className="w-5 h-5 text-destructive" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("Excluir produto?")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("Isso vai remover \"{name}\" da sua biblioteca e dos seus SETs, com cores e histórico de compras. Não dá para desfazer.", { name: product.name })}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDelete}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {t("Excluir")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* Photo / Hero */}
        <div className="w-full rounded-2xl overflow-hidden flex items-center justify-center relative">
          {product.photo_url ? (
            <ShimmerImage src={product.photo_url} alt={product.name} className="w-full h-auto block" responsive sizes="(max-width: 640px) 100vw, 400px" />
          ) : (
            <Icon className="w-20 h-20 text-muted-foreground/20" />
          )}
        </div>

        {/* Title block */}
        <div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium">
            {categoryLabel(product.category)}
          </span>
          <h1 className="text-2xl font-bold text-foreground mt-2">{product.name}</h1>
          <p className="text-muted-foreground">{product.brand}</p>
        </div>

        {/* ── Color Codes Section ── */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">{t("Códigos de Cor")}</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAddingColor(true)}
              className="h-7 px-2 text-xs gap-1 text-primary hover:text-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("Adicionar")}
            </Button>
          </div>

          {colorCodes.length === 0 && !addingColor && (
            <p className="text-sm text-muted-foreground px-4 py-4">
              {t("Nenhum código de cor ainda. Toque em Adicionar para registrar suas tonalidades.")}
            </p>
          )}

          <div className="divide-y divide-border">
            {colorCodes.map((cc) => {
              const swatch = isValidColor(cc.code);
              return (
                <div key={cc.id} className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-7 h-7 rounded-full border border-border shrink-0 shadow-sm"
                      style={swatch ? { backgroundColor: cc.code } : { background: "var(--muted)" }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-mono font-medium text-foreground">{cc.code}</span>
                        {cc.is_current && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold">
                            {t("Atual")}
                          </span>
                        )}
                      </div>
                      {editingNoteId === cc.id ? (
                        <div className="flex items-center gap-1.5 mt-1">
                          <Input
                            autoFocus
                            value={editingNoteValue}
                            onChange={(e) => setEditingNoteValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveNote(cc.id);
                              if (e.key === "Escape") setEditingNoteId(null);
                            }}
                            placeholder={t("Adicionar nota…")}
                            className="h-7 text-xs px-2 py-0"
                          />
                          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => handleSaveNote(cc.id)}>
                            <Check className="w-3.5 h-3.5 text-primary" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => setEditingNoteId(null)}>
                            <X className="w-3.5 h-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setEditingNoteId(cc.id); setEditingNoteValue(cc.note ?? ""); }}
                          className="mt-0.5 text-left"
                        >
                          {cc.note ? (
                            <span className="text-xs text-muted-foreground italic">{cc.note}</span>
                          ) : (
                            <span className="text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors">{t("+ adicionar nota")}</span>
                          )}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {!cc.is_current && (
                        <Button variant="ghost" size="icon" className="h-7 w-7" title={t("Definir como atual")} onClick={() => handleSetCurrent(cc.id)}>
                          <Check className="w-3.5 h-3.5 text-muted-foreground" />
                        </Button>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <Trash2 className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{t("Excluir código de cor?")}</AlertDialogTitle>
                            <AlertDialogDescription>{t("Remover {code} deste produto.", { code: cc.code })}</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDeleteColor(cc.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{t("Excluir")}</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {addingColor && (
            <div className="px-4 py-3 border-t border-border bg-muted/30">
              <p className="text-xs font-medium text-foreground mb-2">{t("Novo código de cor")}</p>
              <div className="flex gap-2 mb-2">
                <Input
                  ref={newCodeRef}
                  placeholder={t("ex: #C4856A ou N30")}
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleAddColor(); if (e.key === "Escape") setAddingColor(false); }}
                  className="h-9 text-sm font-mono"
                />
                {isValidColor(newCode) && (
                  <div className="w-9 h-9 rounded-md border border-border shrink-0" style={{ backgroundColor: newCode }} />
                )}
              </div>
              <Input
                placeholder={t("Nota (opcional) — ex: laranja demais para o verão")}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddColor(); if (e.key === "Escape") setAddingColor(false); }}
                className="h-9 text-sm mb-2"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleAddColor} disabled={!newCode.trim() || savingColor} className="rounded-full flex-1">
                  {savingColor ? t("Salvando…") : t("Salvar")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setAddingColor(false); setNewCode(""); setNewNote(""); }} className="rounded-full">
                  {t("Cancelar")}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* ── Purchase History Section ── */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">{t("Histórico de Compras")}</h2>
              {purchases.length > 0 && (
                <span className="text-xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                  {purchases.length}
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAddingPurchase(true)}
              className="h-7 px-2 text-xs gap-1 text-primary hover:text-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("Registrar")}
            </Button>
          </div>

          {purchases.length === 0 && !addingPurchase && (
            <p className="text-sm text-muted-foreground px-4 py-4">
              {t("Nenhuma compra registrada ainda.")}
            </p>
          )}

          {/* Purchase list */}
          <div className="divide-y divide-border">
            {visiblePurchases.map((p, idx) => (
              <div key={p.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">
                        {formatCurrency(p.price)}
                      </span>
                      {idx === 0 && purchases.length > 1 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold">
                            {t("Mais recente")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-xs text-muted-foreground">
                        {formatDay(p.purchase_date)}
                      </span>
                      {p.store && (
                        <>
                          <span className="text-muted-foreground/40 text-xs">·</span>
                          <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                            <Store className="w-3 h-3" />
                            {p.store}
                          </span>
                        </>
                      )}
                      {p.color_code && (
                        <>
                          <span className="text-muted-foreground/40 text-xs">·</span>
                          <span className="text-xs font-mono text-muted-foreground">{p.color_code}</span>
                        </>
                      )}
                    </div>
                    {/* Price trend */}
                    <div className="mt-1">{getPriceTrend(idx)}</div>
                    {p.notes && (
                      <p className="text-xs text-muted-foreground italic mt-1">{p.notes}</p>
                    )}
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 mt-0.5">
                        <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                      </Button>
                    </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t("Excluir compra?")}</AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("Remover este registro de compra do histórico.")}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDeletePurchase(p.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            {t("Excluir")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>

          {purchases.length > 3 && (
            <button
              onClick={() => setShowAllPurchases(!showAllPurchases)}
              className="w-full flex items-center justify-center gap-1 py-2.5 text-xs text-muted-foreground hover:text-foreground transition-colors border-t border-border"
            >
            {showAllPurchases ? (
                <><ChevronUp className="w-3.5 h-3.5" />{" "}{t("Ver menos")}</>
              ) : (
                <><ChevronDown className="w-3.5 h-3.5" /> {t("Ver mais {n}", { n: purchases.length - 3 })}</>
              )}
            </button>
          )}

          {/* Add purchase form */}
          {addingPurchase && (
            <div className="px-4 py-3 border-t border-border bg-muted/30">
              <p className="text-xs font-medium text-foreground mb-3">{t("Nova compra")}</p>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">{t("Preço *")}</label>
                    <Input
                      autoFocus
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0,00"
                      value={purchaseForm.price}
                      onChange={(e) => setPurchaseForm((f) => ({ ...f, price: e.target.value }))}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">{t("Data *")}</label>
                    <Input
                      type="date"
                      max={toDay()}
                      value={purchaseForm.purchase_date}
                      onChange={(e) => setPurchaseForm((f) => ({ ...f, purchase_date: e.target.value }))}
                      className="h-9 text-sm"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">{t("Código de cor")}</label>
                    <Input
                      placeholder={t("ex: N30")}
                      value={purchaseForm.color_code}
                      onChange={(e) => setPurchaseForm((f) => ({ ...f, color_code: e.target.value }))}
                      className="h-9 text-sm font-mono"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground mb-1 block">{t("Loja")}</label>
                    <Input
                      placeholder={t("ex: Sephora")}
                      value={purchaseForm.store}
                      onChange={(e) => setPurchaseForm((f) => ({ ...f, store: e.target.value }))}
                      className="h-9 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">{t("Notas")}</label>
                  <Input
                    placeholder={t("Observação opcional…")}
                    value={purchaseForm.notes}
                    onChange={(e) => setPurchaseForm((f) => ({ ...f, notes: e.target.value }))}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={handleAddPurchase}
                    disabled={!purchaseForm.price || savingPurchase}
                    className="rounded-full flex-1"
                  >
                    {savingPurchase ? t("Salvando…") : t("Salvar compra")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAddingPurchase(false)}
                    className="rounded-full"
                  >
                    {t("Cancelar")}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Details card */}
        <div className="rounded-xl border border-border bg-card px-4">
          <InfoRow icon={DollarSign} label={t("Preço de Compra")} value={formatCurrency(product.purchase_price)} />
          <InfoRow
            icon={Calendar}
            label={t("Data de Compra")}
            value={formatDay(product.purchase_date, { year: "numeric", month: "long", day: "numeric" })}
          />
          <InfoRow icon={Clock} label={t("Validade após abertura (PAO)")} value={t("{n} meses", { n: product.pao_months })} />
          <InfoRow icon={Repeat} label={t("Frequência de Uso")} value={t(product.usage_frequency === "Occasional" ? "Ocasional" : product.usage_frequency)} />
          {product.weight_grams != null && (
            <InfoRow icon={Weight} label={t("Peso")} value={`${product.weight_grams}g`} />
          )}
        </div>

        {/* Notes */}
        {product.notes && (
          <div className="rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-2 mb-2">
              <StickyNote className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{t("Notas")}</span>
            </div>
            <p className="text-sm text-foreground leading-relaxed">{product.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductDetail;
