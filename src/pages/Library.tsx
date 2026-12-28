import { useEffect, useState, useMemo, useCallback } from "react";
import { Plus, LayoutGrid, List, Search, SlidersHorizontal, X, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import IconButton from "@/components/IconButton";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getCached, setCache } from "@/lib/apiCache";
import ProductCard from "@/components/ProductCard";
import { SkeletonCard } from "@/components/SkeletonCard";
import { toast } from "sonner";
import { CATEGORIES, categoryLabel, normalizeCategory } from "@/lib/categories";
import { errorMessage } from "@/lib/api";
import { locale, t, tn } from "@/lib/i18n";
import igluLogo from "@/assets/iglu-logo.svg";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sparkles } from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  rectSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  purchase_price: number;
  photo_url: string | null;
  pao_months: number;
  purchase_date: string;
  usage_frequency: string;
  is_favorite: boolean;
  created_at: string;
  sort_order: number | null;
  current_color?: string | null;
}

const ALL = "Todas";
const FILTERS = [ALL, ...CATEGORIES];

const SORT_OPTIONS = [
  { value: "custom", label: t("Personalizado") },
  { value: "date_desc", label: t("Mais recentes") },
  { value: "date_asc", label: t("Mais antigas") },
  { value: "price_desc", label: t("Preço: maior → menor") },
  { value: "price_asc", label: t("Preço: menor → maior") },
  { value: "name_asc", label: t("Nome A → Z") },
  { value: "favorites", label: t("Favoritas primeiro") },
];

// ─── Sortable wrappers ────────────────────────────────────────────────────────

const SortableGridItem = ({
  product,
  onClick,
}: {
  product: Product;
  onClick: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: product.id });

  return (
    <div
      ref={setNodeRef}
      className="h-full"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        position: "relative",
      }}
    >
      {/* Drag handle — 44px hit area, visible chip 28px */}
      <button
        {...attributes}
        {...listeners}
        aria-label={t("Arrastar para reordenar")}
        className="absolute top-1 left-1 z-10 h-11 w-11 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
        onClick={(e) => e.stopPropagation()}
        style={{ WebkitUserSelect: "none", userSelect: "none" }}
      >
        <span className="h-7 w-7 rounded-full glass flex items-center justify-center">
          <GripVertical className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
        </span>
      </button>
      <ProductCard product={product} viewMode="grid" onClick={onClick} />
    </div>
  );
};

const SortableListItem = ({
  product,
  onClick,
}: {
  product: Product;
  onClick: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: product.id });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        display: "flex",
        alignItems: "center",
        gap: "8px",
      }}
    >
      <button
        {...attributes}
        {...listeners}
        aria-label={t("Arrastar para reordenar")}
        className="shrink-0 h-11 w-11 flex items-center justify-center text-muted-foreground touch-none cursor-grab active:cursor-grabbing"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical className="w-4 h-4" strokeWidth={1.5} />
      </button>
      <div className="flex-1 min-w-0">
        <ProductCard product={product} viewMode="list" onClick={onClick} />
      </div>
    </div>
  );
};

// ─── Main component ───────────────────────────────────────────────────────────

const Library = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(ALL);
  const [sortBy, setSortBy] = useState("custom");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } })
  );

  useEffect(() => {
    if (!user) return;
    const cacheKey = `library:${user.id}`;
    const cached = getCached<Product[]>(cacheKey);
    if (cached) {
      setProducts(cached);
      setLoading(false);
    }
    const fetchProducts = async () => {
      const [productsRes, colorsRes] = await Promise.all([
        supabase
          .from("products" as any)
          .select("id, name, brand, category, purchase_price, photo_url, pao_months, purchase_date, usage_frequency, is_favorite, created_at, sort_order")
          .eq("user_id", user.id),
        supabase
          .from("product_color_codes" as any)
          .select("product_id, code")
          .eq("user_id", user.id)
          .eq("is_current", true),
      ]);

      if (!productsRes.error && productsRes.data) {
        const currentByProduct: Record<string, string> = {};
        if (!colorsRes.error && colorsRes.data) {
          for (const row of colorsRes.data as any[]) {
            currentByProduct[row.product_id] = row.code;
          }
        }
        const mapped = (productsRes.data as any[]).map((p) => ({
          ...p,
          category: normalizeCategory(p.category),
          current_color: currentByProduct[p.id] ?? null,
        }));
        mapped.sort((a, b) => (a.sort_order ?? 1e9) - (b.sort_order ?? 1e9) || a.created_at.localeCompare(b.created_at));
        setProducts(mapped);
        setCache(cacheKey, mapped);
        setFailed(false);
      } else setFailed(!cached); // sem rede e sem cópia local: antes dizia "coleção vazia"
      setLoading(false);
    };
    fetchProducts();
  }, [user, attempt]);

  const filtered = useMemo(() => {
    let result = [...products];
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)
      );
    }
    if (selectedCategory !== ALL) {
      result = result.filter((p) => p.category === selectedCategory);
    }
    if (sortBy !== "custom") {
      result.sort((a, b) => {
        switch (sortBy) {
          case "date_desc": return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          case "date_asc": return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          case "price_desc": return b.purchase_price - a.purchase_price;
          case "price_asc": return a.purchase_price - b.purchase_price;
          case "name_asc": return a.name.localeCompare(b.name, locale);
          case "favorites": return (b.is_favorite ? 1 : 0) - (a.is_favorite ? 1 : 0);
          default: return 0;
        }
      });
    }
    return result;
  }, [products, search, selectedCategory, sortBy]);

  const isDraggable = sortBy === "custom" && !search.trim() && selectedCategory === ALL;

  const persistOrder = useCallback(
    async (orderedIds: string[]) => {
      if (!user) return;
      const { error } = await (supabase.rpc as any)("reorder_products", { p_ids: orderedIds });
      if (error) toast.error(errorMessage(error, "Não foi possível salvar a nova ordem."));
    },
    [user]
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const next = arrayMove(
      products,
      products.findIndex((p) => p.id === active.id),
      products.findIndex((p) => p.id === over.id),
    ).map((p, i) => ({ ...p, sort_order: i + 1 }));
    setProducts(next);
    if (user) setCache(`library:${user.id}`, next);
    void persistOrder(next.map((p) => p.id));
  };

  const isEmpty = !loading && !failed && products.length === 0;
  const noResults = !loading && products.length > 0 && filtered.length === 0;

  return (
    <div className="min-h-dvh pb-nav bg-background screen-enter">
      {/* Header */}
      <header
        className="sticky top-0 z-40 glass-header"
        style={{ paddingTop: "var(--sat)" }}
      >
        <div className="max-w-lg mx-auto px-3 h-14 flex items-center justify-between">
          <div className="pl-3">
            <img
              src={igluLogo}
              alt="IGLU"
              className="h-[22px]"
              style={{ filter: "brightness(0) saturate(100%) invert(10%) sepia(8%) saturate(800%) hue-rotate(340deg) brightness(90%) contrast(90%)" }}
            />
          </div>
          <div className="flex items-center gap-1">
            <IconButton
              onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")}
              aria-label={viewMode === "grid" ? t("Mudar para lista") : t("Mudar para grade")}
            >
              {viewMode === "grid"
                ? <List className="w-[18px] h-[18px]" strokeWidth={1.7} />
                : <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={1.7} />}
            </IconButton>
            <IconButton
              onClick={() => navigate("/add-product")}
              aria-label={t("Adicionar produto")}
              variant="neu"
            >
              <Plus className="w-5 h-5" strokeWidth={2} />
            </IconButton>
          </div>
        </div>
      </header>

      {/* Search + filters */}
      <div className="max-w-lg mx-auto px-4 pt-3 pb-2 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" strokeWidth={1.5} />
          <input
            placeholder={t("Buscar por nome ou marca…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            enterKeyHint="search"
            className="w-full h-[44px] pl-9 pr-12 rounded-md border border-border bg-card text-[14px] font-body text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              aria-label={t("Limpar busca")}
              className="absolute right-1 top-1/2 -translate-y-1/2 h-11 w-11 flex items-center justify-center text-muted-foreground active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex gap-2 overflow-x-auto no-scrollbar flex-1 py-1 -my-1">
            {FILTERS.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={selectedCategory === cat}
                className={`shrink-0 h-9 px-4 rounded-full font-body text-[12px] uppercase tracking-[0.08em] transition-colors active:scale-95 ${
                  selectedCategory === cat
                    ? "bg-foreground text-btn-dark-fg"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {cat === ALL ? t(ALL) : categoryLabel(cat)}
              </button>
            ))}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label={t("Ordenar produtos")}
                className={`shrink-0 h-11 w-11 flex items-center justify-center rounded-full transition-colors active:scale-95 ${
                  sortBy !== "custom" ? "bg-foreground text-btn-dark-fg" : "bg-muted text-muted-foreground"
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" strokeWidth={1.7} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuRadioGroup value={sortBy} onValueChange={setSortBy}>
                {SORT_OPTIONS.map((opt) => (
                  <DropdownMenuRadioItem key={opt.value} value={opt.value} className="text-sm font-body py-2.5">
                    {opt.label}
                    {opt.value === "custom" && (
                      <span className="ml-1.5 text-[10px] text-muted-foreground">{t("arraste ✦")}</span>
                    )}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Hint when drag is active */}
        {isDraggable && products.length > 1 && (
          <p className="font-body text-[11px] text-muted-foreground flex items-center gap-1.5">
            <GripVertical className="w-3 h-3" strokeWidth={1.5} />
            {t("Segure e arraste para reordenar")}
          </p>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="max-w-lg mx-auto px-6 pt-4">
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} viewMode={viewMode} />
            ))}
          </div>
        </div>
      )}

      {failed && !loading && (
        <div className="flex flex-col items-center px-6 pt-24 text-center">
          <p className="font-body text-[14px] text-muted-foreground mb-4">{t("Não foi possível carregar sua coleção.")}</p>
          <Button onClick={() => { setLoading(true); setAttempt((n) => n + 1); }}>{t("Tentar novamente")}</Button>
        </div>
      )}

      {/* Empty State */}
      {isEmpty && (
        <div className="flex flex-col items-center justify-center px-6 pt-32 animate-fade-in text-center">
          <div className="w-16 h-16 rounded-xl bg-muted flex items-center justify-center mb-6">
            <Sparkles className="w-7 h-7 text-primary" />
          </div>
          <h2 className="font-display text-[20px] font-normal text-foreground mb-3">{t("Sua coleção está vazia")}</h2>
          <p className="font-body font-light text-[14px] text-muted-foreground leading-relaxed max-w-[240px] mb-8">
            {t("Comece a construir sua biblioteca de beleza adicionando seu primeiro produto")}
          </p>
          <Button onClick={() => navigate("/add-product")} className="gap-2 px-8">
            <Plus className="w-4 h-4" />
            {t("Adicionar primeiro produto")}
          </Button>
        </div>
      )}

      {/* No results */}
      {noResults && (
        <div className="flex flex-col items-center justify-center px-6 pt-24 text-center">
          <p className="font-body text-[14px] text-muted-foreground">{t("Nenhum produto encontrado")}</p>
          <button
            onClick={() => { setSearch(""); setSelectedCategory(ALL); }}
            className="font-body text-[13px] text-foreground mt-2 underline underline-offset-2"
          >
            {t("Limpar filtros")}
          </button>
        </div>
      )}

      {/* Products */}
      {!loading && filtered.length > 0 && (
        <div className="max-w-lg mx-auto px-5 pt-6 pb-2 animate-fade-in">
          <p className="font-body text-[11px] text-muted-foreground uppercase tracking-[0.08em] mb-5">
            {tn(filtered.length, "{n} produto", "{n} produtos")}
            {selectedCategory !== ALL && ` · ${categoryLabel(selectedCategory)}`}
          </p>

          {isDraggable ? (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext
                items={filtered.map((p) => p.id)}
                strategy={viewMode === "grid" ? rectSortingStrategy : verticalListSortingStrategy}
              >
                {viewMode === "grid" ? (
                  <div className="grid grid-cols-2 gap-5 auto-rows-fr items-stretch">
                    {filtered.map((product) => (
                      <SortableGridItem
                        key={product.id}
                        product={product}
                        onClick={() => navigate(`/product/${product.id}`)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filtered.map((product) => (
                      <SortableListItem
                        key={product.id}
                        product={product}
                        onClick={() => navigate(`/product/${product.id}`)}
                      />
                    ))}
                  </div>
                )}
              </SortableContext>
            </DndContext>
          ) : (
            viewMode === "grid" ? (
              <div className="grid grid-cols-2 gap-5 auto-rows-fr items-stretch">
                {filtered.map((product) => (
                  <ProductCard key={product.id} product={product} viewMode="grid" onClick={() => navigate(`/product/${product.id}`)} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filtered.map((product) => (
                  <ProductCard key={product.id} product={product} viewMode="list" onClick={() => navigate(`/product/${product.id}`)} />
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

export default Library;
