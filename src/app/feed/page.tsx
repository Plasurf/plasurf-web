import { SocialFeed } from "@/features/feed/components/social-feed";
import { HomeNavigation } from "@/features/home/components/home-navigation";

export default function FeedPage() {
  return (
    <>
      <HomeNavigation active="feed" />
      <SocialFeed />
    </>
  );
}
