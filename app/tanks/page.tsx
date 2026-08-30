import type { Metadata } from "next";
import TankBattle from "@/components/game/TankBattle";

export const metadata: Metadata = {
  title: "Танковая битва | Articta",
  description: "Мини-игра: танки стреляют друг в друга, нажми на танк — и он взорвётся.",
};

export default function TanksPage() {
  return <TankBattle />;
}
