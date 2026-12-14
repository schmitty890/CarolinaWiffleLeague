import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import NewsAvatar from './NewsAvatar';

import { API_BASE } from '../../config';

const MAX_ITEMS = 5;

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function relativeTime(iso) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffSec = Math.round((then - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(diffSec, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  if (abs < 604800) return rtf.format(Math.round(diffSec / 86400), 'day');
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 py-3">
      <div className="h-16 w-16 rounded-full bg-gray-100 shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3 bg-gray-100 rounded w-5/6" />
        <div className="h-3 bg-gray-100 rounded w-2/3" />
      </div>
    </div>
  );
}

function LatestNewsSection() {
  const [posts, setPosts] = useState(null);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/news`);
        if (!res.ok) throw new Error('Failed to load news');
        const data = await res.json();
        if (!cancelled) setPosts((data.news || []).slice(0, MAX_ITEMS));
      } catch (err) {
        if (!cancelled) setErrored(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Silently hide on error or empty — this is supplemental, not the main hero.
  if (errored) return null;
  if (posts !== null && posts.length === 0) return null;

  return (
    <section className="bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-lg border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-gray-200">
            <h2 className="text-2xl font-extrabold text-cwl-navy">Latest News</h2>
            <Link to="/news" className="text-sm font-semibold text-cwl-red hover:underline">
              See all &rarr;
            </Link>
          </div>
          <div className="divide-y divide-gray-100 px-5 sm:px-6">
            {posts === null
              ? Array.from({ length: 3 }).map((_, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <SkeletonRow key={i} />
              ))
              : posts.map((p) => (
                <Link
                  key={p.id}
                  to={`/news/${p.id}`}
                  className="flex items-start gap-4 py-4 hover:bg-gray-50 -mx-5 sm:-mx-6 px-5 sm:px-6 rounded-md"
                >
                  <NewsAvatar team={p.team} size="md" bare />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <h3 className="text-base sm:text-lg font-semibold text-gray-900 leading-snug line-clamp-2">
                        {p.title}
                      </h3>
                      <span className="text-xs text-gray-500 shrink-0 mt-1">
                        {relativeTime(p.publishedAt)}
                      </span>
                    </div>
                    {p.body && (
                      <p className="mt-1 text-sm text-gray-600 line-clamp-2">
                        {p.body}
                      </p>
                    )}
                    <span className="mt-2 inline-block text-xs font-semibold uppercase tracking-wider text-cwl-red">
                      Read more &rarr;
                    </span>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default LatestNewsSection;
