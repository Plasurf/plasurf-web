"use client";

import { useSearchParams } from "next/navigation";
import { ExploreScreen } from "@/features/explore/components/discover";
import { SocialFeed } from "@/features/feed/components/social-feed";
import { HomeMap } from "./home-map";
import { HomeNavigation } from "./home-navigation";

export function Home() {
  const params = useSearchParams();
  const placeFeedId = params.get("placeFeed") || undefined;
  // The map comes first (a place-based SNS); the feed lives at /feed. An old
  // `view=feed` link still shows the feed, an old `view=map` one the map.
  const showMap = params.get("view") !== "feed" || !!placeFeedId;
  // An old `/?q=` link shows search results.
  if (params.get("q")?.trim()) return <ExploreScreen />;

  function openPlaceFeed(id: string) {
    if (id === placeFeedId) return;
    const url = new URL(window.location.href);
    url.searchParams.set("placeFeed", id);
    if (placeFeedId) {
      const openedFromMap = window.history.state?.homePlaceFeed === placeFeedId;
      window.history.replaceState(openedFromMap ? { homePlaceFeed: id } : null, "", url);
    } else {
      window.history.pushState({ homePlaceFeed: id }, "", url);
    }
  }

  function closePlaceFeed() {
    if (!placeFeedId) return;
    if (window.history.state?.homePlaceFeed === placeFeedId) {
      window.history.back();
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.delete("placeFeed");
    url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  }

  return (
    <>
      <HomeNavigation active={showMap ? "map" : "feed"} />
      {showMap ? (
        <HomeMap
          placeFeedId={placeFeedId}
          onOpenPlaceFeed={openPlaceFeed}
          onClosePlaceFeed={closePlaceFeed}
        />
      ) : <SocialFeed />}
    </>
  );
}
