import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ComingSoon from '../components/ComingSoon';
import { categoryLabel, categoryBadgeClasses } from '../components/news/categories';

import { API_BASE } from '../config';

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(undefined, {
    month: 'long', day: 'numeric', year: 'numeric',
  });
}

function renderParagraphs(body) {
  if (!body) return null;
  return body.split(/\n\n+/).map((p, i) => (
    // eslint-disable-next-line react/no-array-index-key
    <p key={i} className="mt-3 text-gray-800 leading-relaxed whitespace-pre-line">
      {p}
    </p>
  ));
}

function resolveImageUrl(url) {
  if (!url) return '';
  return url.startsWith('http') ? url : `${API_BASE}${url}`;
}

function News() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/news`);
        if (!res.ok) throw new Error('Failed to load news');
        const data = await res.json();
        if (!cancelled) setPosts(data.news || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-gray-500 text-center">
        Loading news…
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
          {error}
        </div>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <ComingSoon
        title="News"
        subtitle="Announcements, recaps, and league updates."
        blurb="Posts from the commissioner — trade announcements, rule amendments, game recaps, and season news. Nothing published yet."
      />
    );
  }

  return (
    <div className="bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-cwl-navy">News</h1>
        <p className="mt-2 text-gray-600">Announcements, recaps, and league updates.</p>

        <div className="mt-8 space-y-10">
          {posts.map((p) => (
            <article
              key={p.id}
              className="border-b border-gray-200 pb-10 last:border-b-0 last:pb-0"
            >
              <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${categoryBadgeClasses(p.category)}`}>
                {categoryLabel(p.category)}
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-cwl-navy tracking-tight">
                <Link to={`/news/${p.id}`} className="hover:underline">
                  {p.title}
                </Link>
              </h2>
              <p className="mt-2 text-xs text-gray-500">
                <time>{formatDate(p.publishedAt)}</time>
                <span className="mx-2">·</span>
                <span>{p.author?.name || 'Carolina Wiffle League'}</span>
              </p>
              {p.imageUrl && (
                <Link to={`/news/${p.id}`} className="block mt-4">
                  <img
                    src={resolveImageUrl(p.imageUrl)}
                    alt={p.imageCaption || p.title}
                    className="w-full rounded-lg border border-gray-200 object-cover max-h-96"
                  />
                </Link>
              )}
              <div className="mt-2">{renderParagraphs(p.body)}</div>
              <Link
                to={`/news/${p.id}`}
                className="mt-4 inline-block text-xs font-semibold uppercase tracking-wider text-cwl-red hover:underline"
              >
                Read more &rarr;
              </Link>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

export default News;
