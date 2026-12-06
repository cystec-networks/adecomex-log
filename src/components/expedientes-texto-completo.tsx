import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export function ExpedientesTextoCompleto({ texto, children }: { texto: string; children?: ReactNode }) {
  return <TooltipProvider delayDuration={250}>
    <Tooltip><TooltipTrigger asChild><span tabIndex={0} className="block min-w-0 max-w-full truncate">{children ?? texto}</span></TooltipTrigger>
      <TooltipContent className="max-w-[min(28rem,90vw)] whitespace-pre-wrap break-words text-[13px]">{texto}</TooltipContent>
    </Tooltip>
  </TooltipProvider>;
}