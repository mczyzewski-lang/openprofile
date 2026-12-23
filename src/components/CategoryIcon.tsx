import { Activity, Apple, BookOpen, Brain, Briefcase, Calculator, Compass, Cpu, Dumbbell, Handshake, House, Landmark, Megaphone, MessageCircle, PawPrint, Ruler, Scale, Sofa, Target, type LucideIcon } from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  brain: Brain, scale: Scale, landmark: Landmark, calculator: Calculator, apple: Apple, activity: Activity, handshake: Handshake, sofa: Sofa,
  home: House, message: MessageCircle, dumbbell: Dumbbell, briefcase: Briefcase, megaphone: Megaphone, cpu: Cpu, book: BookOpen, compass: Compass,
  ruler: Ruler, target: Target, paw: PawPrint,
};

export function CategoryIcon({ name, size = 22 }: { name: string; size?: number }) {
  const I = MAP[name] ?? Briefcase;
  return <I size={size} strokeWidth={1.6} aria-hidden="true" />;
}
