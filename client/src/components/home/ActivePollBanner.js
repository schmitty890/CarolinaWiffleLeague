import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { API_BASE } from '../../config';

function ActivePollBanner() {
  const [poll, setPoll] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/polls`);
        if (!res.ok) return;
        const data = await res.json();
        const open = (data.polls || []).find((p) => p.isOpen);
        if (!cancelled) setPoll(open || null);
      } catch (_err) {
        /* non-critical */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!poll) return null;

  return (
    <section className="bg-cwl-cream border-y border-cwl-navy/20">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-cwl-red">
              Active poll
            </p>
            <h3 className="mt-1 text-base sm:text-lg font-bold text-cwl-navy leading-snug">
              {poll.question}
            </h3>
          </div>
          <Link
            to="/polls"
            className="inline-block bg-cwl-navy hover:bg-[#001f45] text-white font-semibold px-4 py-2 rounded-md text-sm shrink-0"
          >
            Vote &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}

export default ActivePollBanner;
