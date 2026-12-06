import { Heart } from "lucide-react";

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-lavender text-primary"><Heart size={20} aria-hidden="true" /></span>
      <span className="font-display text-2xl font-semibold tracking-tight">HerCircle</span>
    </div>
  );
}
