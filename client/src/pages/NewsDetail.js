import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
    <p key={i} className="mt-4 text-gray-800 leading-relaxed whitespace-pre-line">
      {p}
    </p>
  ));
}

function resolveImageUrl(url) {
  if (!url) return '';
  return url.startsWith('http') ? url : `${API_BASE}${url}`;
}

function NewsDetail() {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_BASE}/api/news/${id}`);
        if (res.status === 404) {
          throw new Error('Post not found');
        }
        if (!res.ok) throw new Error('Failed to load post');
        const data = await res.json();
        if (!cancelled) setPost(data.post);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-gray-500 text-center">
        Loading…
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-cwl-navy">Post not found</h1>
        <p className="mt-2 text-gray-600">
          {error || 'That article may have been unpublished.'}
        </p>
        <Link
          to="/news"
          className="mt-6 inline-block bg-cwl-navy hover:bg-[#001f45] text-white font-semibold px-5 py-2.5 rounded-md"
        >
          Back to News
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Link to="/news" className="text-sm text-cwl-red hover:underline">
          &larr; All news
        </Link>

        <article className="mt-4">
          <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${categoryBadgeClasses(post.category)}`}>
            {categoryLabel(post.category)}
          </span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-cwl-navy tracking-tight">
            {post.title}
          </h1>
          <p className="mt-3 text-sm text-gray-500">
            <time>{formatDate(post.publishedAt)}</time>
            <span className="mx-2">·</span>
            <span>{post.author?.name || 'Carolina Wiffle League'}</span>
            {post.team && (
              <>
                <span className="mx-2">·</span>
                <Link to={`/teams/${post.team.slug || post.team.id}`} className="font-semibold text-cwl-navy hover:underline">
                  {post.team.name}
                </Link>
              </>
            )}
          </p>

          {post.imageUrl && (
            <figure className="mt-6">
              <img
                src={resolveImageUrl(post.imageUrl)}
                alt={post.imageCaption || post.title}
                className="w-full rounded-lg border border-gray-200 object-cover max-h-[520px]"
              />
              {post.imageCaption && (
                <figcaption className="mt-2 text-xs text-gray-500 italic">
                  {post.imageCaption}
                </figcaption>
              )}
            </figure>
          )}

          <div className="mt-2">{renderParagraphs(post.body)}</div>
        </article>
      </div>
    </div>
  );
}

export default NewsDetail;
