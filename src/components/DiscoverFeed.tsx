import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, UserPlus, UserCheck, Layers } from "lucide-react";
import ShimmerImage from "@/components/ShimmerImage";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { fetchSetProducts } from "@/lib/api";
import { t } from "@/lib/i18n";

const PAGE_SIZE = 10;

/** A ocasião é texto livre, então o filtro procura o termo nos dois idiomas. */
const OCCASIONS: Record<string, string[]> = {
  Dia: ["dia", "day"], Noite: ["noite", "night"], Trabalho: ["trabalho", "work"],
  Glam: ["glam"], Natural: ["natural"], Date: ["date", "encontro"],
};

interface DiscoverSet {
  id: string;
  name: string;
  occasion: string | null;
  photo_url: string | null;
  likes_count: number;
  user_id: string;
  product_photos: (string | null)[];
  total_products: number;
  creator_name: string | null;
  creator_avatar: string | null;
}

const toggled = (set: Set<string>, id: string) => {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
};

const DiscoverFeed = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [sets, setSets] = useState<DiscoverSet[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  const [filter, setFilter] = useState<string | null>(null);

  const [likedSetIds, setLikedSetIds] = useState<Set<string>>(new Set());
  const [followedUserIds, setFollowedUserIds] = useState<Set<string>>(new Set());

  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const requestRef = useRef(0);
  const [failed, setFailed] = useState(false);

  const fetchPage = useCallback(
    async (pageNum: number, currentFilter: string | null, reset: boolean) => {
      if (loadingRef.current && !reset) return;
      // Trocar o filtro durante uma busca descarta a resposta antiga (antes a troca era ignorada).
      const request = ++requestRef.current;
      const stale = () => request !== requestRef.current;
      loadingRef.current = true;
      setLoading(true);

      const from = pageNum * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let query = (supabase.from("sets" as any) as any)
        .select("id, name, occasion, photo_url, likes_count, user_id")
        .eq("is_public", true)
        .range(from, to)
        .order("likes_count", { ascending: false })
        .order("id"); // desempate: sem ele, SETs repetiam ou sumiam entre as páginas

      if (currentFilter) {
        query = query.or(OCCASIONS[currentFilter].map((w) => `occasion.ilike.%${w}%`).join(","));
      }

      const { data, error } = await query;

      if (stale()) return;
      if (error || !data) {
        setFailed(true);
        setInitialLoad(false); // antes o carregamento girava para sempre
        setHasMore(false);
        setLoading(false);
        loadingRef.current = false;
        return;
      }

      const mapped: DiscoverSet[] = (data as any[]).map((s) => {
        return {
          id: s.id,
          name: s.name,
          occasion: s.occasion,
          photo_url: s.photo_url,
          likes_count: s.likes_count ?? 0,
          user_id: s.user_id,
          total_products: 0,
          product_photos: [],
          creator_name: null,
          creator_avatar: null,
        };
      });

      if (mapped.length < PAGE_SIZE) setHasMore(false);
      else setHasMore(true);

      const userIds = [...new Set(mapped.map((s) => s.user_id))];
      const setIds = mapped.map((s) => s.id);

      const [productsRes, profilesRes, likesRes, followsRes] = await Promise.all([
        fetchSetProducts(setIds),
        // Usa profiles_public (view sem monthly_budget) para dados de outros usuários
        (supabase.from("profiles_public" as any) as any).select("user_id, display_name, avatar_url").in("user_id", userIds),
        user ? (supabase.from("set_likes" as any) as any).select("set_id").eq("user_id", user.id).in("set_id", setIds) : Promise.resolve({ data: [] }),
        user ? (supabase.from("user_follows" as any) as any).select("following_id").eq("follower_id", user.id).in("following_id", userIds) : Promise.resolve({ data: [] }),
      ]);

      const profileMap: Record<string, { name: string | null; avatar: string | null }> = {};
      for (const p of profilesRes.data ?? []) {
        profileMap[p.user_id] = { name: p.display_name, avatar: p.avatar_url };
      }

      if (stale()) return;
      const photos: Record<string, (string | null)[]> = {};
      for (const p of productsRes) (photos[p.set_id] ??= []).push(p.photo_url);

      const finalMapped = mapped.map((s) => ({
        ...s,
        total_products: photos[s.id]?.length ?? 0,
        product_photos: photos[s.id]?.slice(0, 5) ?? [],
        creator_name: profileMap[s.user_id]?.name ?? null,
        creator_avatar: profileMap[s.user_id]?.avatar ?? null,
      }));

      const newLikedIds = new Set<string>((likesRes.data ?? []).map((r: any) => r.set_id as string));
      const newFollowedIds = new Set<string>((followsRes.data ?? []).map((r: any) => r.following_id as string));

      if (reset) {
        setSets(finalMapped);
        setLikedSetIds(newLikedIds);
        setFollowedUserIds(newFollowedIds);
      } else {
        setSets((prev) => [...prev, ...finalMapped.filter((n) => !prev.some((p) => p.id === n.id))]);
        setLikedSetIds((prev) => new Set<string>([...prev, ...newLikedIds]));
        setFollowedUserIds((prev) => new Set<string>([...prev, ...newFollowedIds]));
      }

      setInitialLoad(false);
      setLoading(false);
      loadingRef.current = false;
    },
    [user]
  );

  useEffect(() => {
    setPage(0);
    setHasMore(true);
    setInitialLoad(true);
    setFailed(false);
    fetchPage(0, filter, true);
  }, [filter, fetchPage]);

  useEffect(() => {
    if (!sentinelRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingRef.current) {
          const nextPage = page + 1;
          setPage(nextPage);
          fetchPage(nextPage, filter, false);
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [page, hasMore, filter, fetchPage, sets.length]);

  const toggleLike = async (set: DiscoverSet, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    const liked = likedSetIds.has(set.id);

    setLikedSetIds((prev) => toggled(prev, set.id));
    setSets((prev) =>
      prev.map((s) =>
        s.id === set.id ? { ...s, likes_count: s.likes_count + (liked ? -1 : 1) } : s
      )
    );

    const table = supabase.from("set_likes" as any) as any;
    const { error } = liked
      ? await table.delete().eq("user_id", user.id).eq("set_id", set.id)
      : await table.insert({ user_id: user.id, set_id: set.id });
    if (error && error.code !== "23505") {
      setLikedSetIds((prev) => toggled(prev, set.id));
      setSets((prev) => prev.map((s) => (s.id === set.id ? { ...s, likes_count: s.likes_count + (liked ? 1 : -1) } : s)));
    }
  };

  const toggleFollow = async (userId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || userId === user.id) return;
    const followed = followedUserIds.has(userId);

    setFollowedUserIds((prev) => toggled(prev, userId));

    const table = supabase.from("user_follows" as any) as any;
    const { error } = followed
      ? await table.delete().eq("follower_id", user.id).eq("following_id", userId)
      : await table.insert({ follower_id: user.id, following_id: userId });
    if (error && error.code !== "23505") setFollowedUserIds((prev) => toggled(prev, userId));
  };

  return (
    <div className="px-6 pt-4 pb-4">
      {/* Occasion filters */}
      <div className="flex gap-2 overflow-x-auto pb-3 no-scrollbar">
        <button
          onClick={() => setFilter(null)}
          className="shrink-0 h-11 px-4 rounded-sm font-body text-[12px] uppercase tracking-[0.08em] transition-colors"
          style={{
            backgroundColor: !filter ? "hsl(var(--foreground))" : "hsl(var(--muted))",
            color: !filter ? "hsl(var(--btn-primary-fg))" : "hsl(var(--muted-foreground))",
          }}
        >
          {t("Todos")}
        </button>
        {Object.keys(OCCASIONS).map((occ) => (
          <button
            key={occ}
            onClick={() => setFilter(occ === filter ? null : occ)}
            className="shrink-0 h-11 px-4 rounded-sm font-body text-[12px] uppercase tracking-[0.08em] transition-colors"
            style={{
              backgroundColor: filter === occ ? "hsl(var(--foreground))" : "hsl(var(--muted))",
              color: filter === occ ? "hsl(var(--btn-primary-fg))" : "hsl(var(--muted-foreground))",
            }}
          >
            {t(occ)}
          </button>
        ))}
      </div>

      {/* Masonry grid */}
      {initialLoad ? (
        <div className="flex justify-center pt-16">
          <div className="w-6 h-6 border-[1.5px] border-foreground border-t-transparent rounded-full animate-spin" />
        </div>
      ) : failed && sets.length === 0 ? (
        <div className="flex flex-col items-center pt-20 text-center">
          <p className="font-body text-[14px] text-muted-foreground mb-4">{t("Não foi possível carregar os SETs.")}</p>
          <Button onClick={() => { setFailed(false); setInitialLoad(true); fetchPage(0, filter, true); }}>{t("Tentar novamente")}</Button>
        </div>
      ) : sets.length === 0 ? (
        <div className="flex flex-col items-center justify-center pt-20 text-center">
          <Layers className="w-9 h-9 text-muted-foreground/30 mb-3" strokeWidth={1.5} />
          <p className="font-body font-light text-[13px] text-muted-foreground">{t("Nenhum set público encontrado")}</p>
        </div>
      ) : (
        <div className="columns-2 gap-3">
          {sets.map((set) => {
            const liked = likedSetIds.has(set.id);
            const followed = followedUserIds.has(set.user_id);
            const isOwn = user?.id === set.user_id;

            return (
              <div
                key={set.id}
                className="break-inside-avoid mb-3 rounded-xl bg-card overflow-hidden cursor-pointer"
                style={{ boxShadow: "0 1px 3px rgba(26,23,20,0.06)", border: "1px solid hsl(var(--border))" }}
                onClick={() => navigate(`/sets/${set.id}`)}
              >
                {/* Polaroid-style padded photo */}
                <div className="p-2 pb-1">
                  <div className="relative rounded-[8px] overflow-hidden">
                    {set.photo_url ? (
                      <ShimmerImage
                        src={set.photo_url}
                        alt={set.name}
                        className="w-full h-auto block"
                        responsive
                        sizes="(max-width: 640px) 50vw, 200px"
                      />
                    ) : (
                      <div className="w-full aspect-[4/5] bg-muted flex items-center justify-center">
                        <Layers className="w-7 h-7 text-muted-foreground/30" strokeWidth={1.5} />
                      </div>
                    )}

                    {/* Occasion badge — top left */}
                    {set.occasion && (
                      <div className="absolute top-1.5 left-1.5">
                        <span
                          className="font-body text-[10px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-sm"
                          style={{ backgroundColor: "rgba(253,250,247,0.92)", color: "hsl(var(--foreground))" }}
                        >
                          {set.occasion}
                        </span>
                      </div>
                    )}

                    {/* Like — top right */}
                    <button
                      onClick={(e) => toggleLike(set, e)}
                      aria-label={t("Curtir")}
                      aria-pressed={liked}
                      className="absolute top-1 right-1 flex items-center gap-1 min-h-[36px] px-2.5 rounded-sm"
                      style={{ backgroundColor: "rgba(253,250,247,0.88)" }}
                    >
                      <Heart
                        className="w-3 h-3 transition-colors"
                        style={{
                          fill: liked ? "hsl(var(--primary))" : "none",
                          color: liked ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                        }}
                        strokeWidth={1.5}
                      />
                      <span className="font-body text-[11px] text-muted-foreground">{set.likes_count}</span>
                    </button>
                  </div>

                  {/* Style capsule — 4 products + "+X more" slot */}
                  {set.total_products > 0 && (
                    <div className="mt-2">
                      <p className="font-body text-[10px] uppercase tracking-[0.06em] text-muted-foreground mb-1">
                        {t("Produtos usados")}
                      </p>
                      <div className="flex gap-1">
                        {/* Show up to 4 product photos — fixed small size */}
                        {Array.from({ length: Math.min(4, set.total_products) }).map((_, i) => {
                          const photo = set.product_photos[i];
                          return photo ? (
                            <div key={i} className="w-9 h-9 rounded-[4px] shrink-0 overflow-hidden relative">
                              <ShimmerImage src={photo} alt="" className="w-full h-full object-contain" width={36} height={36} responsive sizes="36px" />
                            </div>
                          ) : (
                            <div
                              key={i}
                              className="w-9 h-9 rounded-[4px] bg-muted shrink-0"
                            />
                          );
                        })}

                        {/* "+X" overflow slot */}
                        {set.total_products > 4 && (
                          <div
                            className="w-9 h-9 rounded-[4px] shrink-0 flex items-center justify-center"
                            style={{ backgroundColor: "hsl(var(--foreground))" }}
                          >
                            <span
                              className="font-body font-medium leading-none"
                              style={{ fontSize: "9px", color: "hsl(var(--btn-primary-fg))" }}
                            >
                              +{set.total_products - 4}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Set name */}
                  <p className="font-body font-medium text-[12px] text-foreground leading-snug line-clamp-2 mt-2">
                    {set.name}
                  </p>
                </div>

                {/* Creator row */}
                <div
                  className="flex items-center justify-between px-2 pb-2 pt-0.5 gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    className="flex items-center gap-1.5 min-w-0 flex-1"
                    onClick={(e) => { e.stopPropagation(); navigate(`/user/${set.user_id}`); }}
                  >
                    {set.creator_avatar ? (
                      <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 border border-border relative">
                        <ShimmerImage src={set.creator_avatar} alt="" className="w-full h-full object-cover" width={20} height={20} />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-muted border border-border flex items-center justify-center shrink-0">
                        <span className="font-body text-[8px] text-muted-foreground font-medium">
                          {(set.creator_name || "?")[0].toUpperCase()}
                        </span>
                      </div>
                    )}
                    <span className="font-body text-[11px] text-foreground/70 truncate font-medium">
                      {set.creator_name || t("Usuária")}
                    </span>
                  </button>

                  {!isOwn && (
                    <button
                      onClick={(e) => toggleFollow(set.user_id, e)}
                      className="shrink-0 flex items-center gap-1 min-h-[36px] px-2 rounded-sm font-body text-[11px] font-medium transition-colors"
                      style={{
                        backgroundColor: followed ? "hsl(var(--muted))" : "hsl(var(--foreground))",
                        color: followed ? "hsl(var(--muted-foreground))" : "hsl(var(--btn-primary-fg))",
                      }}
                    >
                      {followed ? <UserCheck className="w-2.5 h-2.5" /> : <UserPlus className="w-2.5 h-2.5" />}
                      {followed ? t("Seguindo") : t("Seguir")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div ref={sentinelRef} className="h-8" />
      {loading && !initialLoad && (
        <div className="flex justify-center py-4">
          <div className="w-5 h-5 border-[1.5px] border-foreground border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
};

export default DiscoverFeed;
