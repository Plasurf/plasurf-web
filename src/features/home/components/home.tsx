"use client";

import { useSearchParams } from "next/navigation";
import { ExploreScreen } from "@/features/explore/components/discover";
import { SocialFeed } from "@/features/feed/components/social-feed";
import { HomeMap } from "./home-map";
import { HomeNavigation } from "./home-navigation";
import type { PlaceFeedTab } from "./home-place-feed";
import { setMapParams } from "./home-map-chrome";

export function Home() {
  const params = useSearchParams();
  const placeFeedId = params.get("placeFeed") || undefined;
  // The open place feed's tab (`feedTab=posts`); records when absent.
  const placeFeedTab: PlaceFeedTab = params.get("feedTab") === "posts" ? "posts" : "records";
  // The map comes first (a place-based SNS); the feed lives at /feed. An old
  // `view=feed` link still shows the feed, an old `view=map` one the map.
  const showMap = params.get("view") !== "feed" || !!placeFeedId;
  // An old `/?q=` link shows search results.
  if (params.get("q")?.trim()) return <ExploreScreen />;

  function openPlaceFeed(id: string, tab: PlaceFeedTab = "records") {
    if (id === placeFeedId) return;
    const url = new URL(window.location.href);
    url.searchParams.set("placeFeed", id);
    // Its pin is the selected one; closing the feed leaves that pin's card.
    url.searchParams.set("place", id);
    if (tab === "posts") url.searchParams.set("feedTab", "posts");
    else url.searchParams.delete("feedTab");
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
      // Back to the entry the feed was opened from. A feed switched to
      // another pin meanwhile leaves that pin's card, not the first one.
      const shown = placeFeedId;
      window.addEventListener("popstate", () => setMapParams({ place: shown }), { once: true });
      window.history.back();
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.delete("placeFeed");
    url.searchParams.delete("feedTab");
    url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  }

  return (
    <>
      <HomeNavigation active={showMap ? "map" : "feed"} />
      {showMap ? (
        <HomeMap
          placeFeedId={placeFeedId}
          placeFeedTab={placeFeedTab}
          onPlaceFeedTab={(tab) => setMapParams({ feedTab: tab === "posts" ? "posts" : null })}
          onOpenPlaceFeed={openPlaceFeed}
          onClosePlaceFeed={closePlaceFeed}
        />
      ) : <SocialFeed />}
    </>
  );
}
