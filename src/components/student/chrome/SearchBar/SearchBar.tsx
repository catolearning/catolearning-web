'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { assets } from '@/assets/assets';
import styles from './SearchBar.module.css';

// Course search box; submitting goes to /course-list/<query>. `data`
// pre-fills it with the current query on the results page.
const SearchBar = ({ data }: { data?: string }) => {
  const router = useRouter();
  const [input, setInput] = useState(data ?? '');

  const onSearchHandler = (e: FormEvent) => {
    e.preventDefault();
    const query = input.trim();
    router.push(query ? `/course-list/${encodeURIComponent(query)}` : '/course-list');
  };

  return (
    <form onSubmit={onSearchHandler} className={styles.form}>
      <Image className={styles.icon} src={assets.search_icon} alt="search_icon" width={18} height={18} />
      <input
        onChange={(e) => setInput(e.target.value)}
        value={input}
        type="text"
        className={styles.input}
        placeholder="Search for courses"
      />
      <button type="submit" className={styles.button}>
        Search
      </button>
    </form>
  );
};

export default SearchBar;
