import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

/** The icon turns into a check mark only when the text really is on the clipboard. */
export default function CopyButton({ text, disabled }: { text: string; disabled?: boolean }) {
  const [done, setDone] = useState(false);
  const timer = useRef<number>();
  const still = useReducedMotion();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true); window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setDone(false), 1800);
    } catch { toast.error("Kunde inte kopiera. Markera texten i stället."); }
  };
  const Icon = done ? Check : Copy;
  return <button type="button" className="ab-btn ab-btn-main" disabled={disabled} onClick={() => void copy()}>
    <span className="ab-swap" aria-hidden="true"><AnimatePresence mode="wait" initial={false}>
      <motion.span key={done ? "done" : "copy"} initial={still ? false : { scale: .4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={still ? undefined : { scale: .4, opacity: 0 }} transition={{ duration: .12 }}><Icon size={16} /></motion.span>
    </AnimatePresence></span>
    <span aria-live="polite">{done ? "Kopierat" : "Kopiera"}</span>
  </button>;
}
