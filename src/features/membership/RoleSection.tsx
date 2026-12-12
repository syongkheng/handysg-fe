import { View } from "react-native";
import type { MembershipSide } from "@/api/membership";
import { space } from "@/theme";
import { MembershipHero } from "./MembershipHero";
import { MembershipCta } from "./MembershipCta";
import { Milestones } from "./Milestones";
import { Roadmap } from "./Roadmap";
import { YearRecap } from "./YearRecap";

/** One side's membership page content: the hero, the call to action, the roadmap and the milestones. */
export function RoleSection({ side }: { side: MembershipSide }) {
  return (
    <View style={{ gap: space[6] }}>
      <MembershipHero side={side} />
      <MembershipCta side={side} />
      <YearRecap side={side} />
      <Roadmap side={side} />
      <Milestones side={side} />
    </View>
  );
}
