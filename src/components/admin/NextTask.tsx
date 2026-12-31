import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Task } from "@/lib/adminBase";

/** One thing at a time. The full list stays below for anyone who wants the overview. */
export default function NextTask({ tasks, empty }: { tasks: Task[]; empty: string }) {
  const [index, setIndex] = useState(0);
  const still = useReducedMotion();
  const position = tasks.length ? index % tasks.length : 0;
  const task = tasks[position];
  return <section className="ab-next" aria-labelledby="ab-next-title">
    <div className="ab-next-top"><h2 id="ab-next-title">Gör det här först</h2>{tasks.length > 1 && <span>{position + 1} av {tasks.length}</span>}</div>
    <div className="ab-next-stage" aria-live="polite"><AnimatePresence mode="wait" initial={false}>
      <motion.div key={task?.id ?? "empty"} initial={still ? false : { opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={still ? undefined : { opacity: 0, x: -28 }} transition={{ duration: .16, ease: [.2, .8, .2, 1] }}>
        <strong>{task?.title ?? empty}</strong>{task && <p>{task.detail}</p>}
      </motion.div>
    </AnimatePresence></div>
    {task && <div className="ab-actions"><Link className="ab-btn ab-btn-paper" to={task.to}>Öppna</Link>{tasks.length > 1 && <button className="ab-btn ab-btn-clear" onClick={() => setIndex(position + 1)}>Visa nästa</button>}</div>}
  </section>;
}
