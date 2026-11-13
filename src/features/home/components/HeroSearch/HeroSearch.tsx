'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { IconSearch } from '@/shared/ui/icons';
import styles from './HeroSearch.module.css';

// Search straight from the hero: opens the course list with the search filled in (/course-list/<query>,
// which the list already reads), or the whole list when empty.
export default function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/course-list/${encodeURIComponent(q)}` : '/course-list');
  };

  return (
    <form className={styles.search} role="search" onSubmit={submit}>
      <label htmlFor="hero-search" className="sr-only">
        Search courses or topics
      </label>
      <IconSearch className={styles.icon} />
      <input
        id="hero-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search courses or topics…"
        className={styles.input}
        enterKeyHint="search"
      />
      <button type="submit" className={styles.go}>
        Search
      </button>
    </form>
  );
}
