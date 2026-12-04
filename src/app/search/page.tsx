"use client";

import { useMemo, useState } from "react";
import { DEMO_ACCOUNTS, DEMO_POSTS } from "@/lib/demo/content";
import { Avatar, DemoTag } from "@/components/ui";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const accounts = useMemo(
    () => (q ? DEMO_ACCOUNTS.filter((a) => a.handle.includes(q) || a.name.toLowerCase().includes(q)) : []),
    [q],
  );
  const posts = useMemo(
    () => (q ? DEMO_POSTS.filter((p) => p.caption.toLowerCase().includes(q)) : []),
    [q],
  );

  return (
    <section>
      <h1 className="page-title">Search</h1>
      <label className="field">
        <span className="sr-only">Search demo content</span>
        <input
          type="search"
          placeholder="Search demo accounts and posts"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </label>
      <p className="fineprint">Searches demo content on this device. General Instagram search is not available through the official API.</p>

      {q && accounts.length === 0 && posts.length === 0 && <p className="muted">No demo results for “{query}”.</p>}

      {accounts.length > 0 && (
        <>
          <h2 className="section-title">Accounts</h2>
          <ul className="result-list">
            {accounts.map((a) => (
              <li key={a.handle}>
                <Avatar hue={a.hue} label={a.handle} size={40} />
                <div>
                  <strong>{a.handle}</strong> <DemoTag />
                  <div className="muted">{a.name}</div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {posts.length > 0 && (
        <>
          <h2 className="section-title">Posts</h2>
          <ul className="result-list">
            {posts.map((p) => (
              <li key={p.id}>
                <div className="thumb" style={{ background: `linear-gradient(160deg, hsl(${p.art[0]} 55% 75%), hsl(${p.art[1]} 60% 45%))` }} />
                <div>
                  <strong>{p.author.handle}</strong> <DemoTag />
                  <div className="muted">{p.caption}</div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
