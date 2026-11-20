"use client";

import Image from "next/image";
import { useState } from "react";
import { createPortal } from "react-dom";
import CardLinks from "@/features/legal/components/CardLinks";
import ShareCard from "@/features/legal/components/ShareCard";
import Modal from "@/shared/ui/Modal";
import { IconClose } from "@/shared/ui/icons";
import styles from "./PersonCard.module.css";
import { LAYER } from '@/shared/lib/layers';

export interface PersonCardProps {
  /** The card's id, the anchor a shared link (/about#…) lands on. */
  anchor: string;
  name: string;
  imageUrl: string;
  role: string;
  bio: string;
  links: string[];
  /** The year they joined, or empty. */
  since: string;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[a-z]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

function Photo({
  name,
  imageUrl,
  sizes,
  className,
}: {
  name: string;
  imageUrl: string;
  sizes: string;
  className: string;
}) {
  return (
    <div className={className}>
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          width={560}
          height={700}
          sizes={sizes}
          className={styles.mediaImg}
        />
      ) : (
        <span className={styles.mediaInitials} aria-hidden="true">
          {initials(name)}
        </span>
      )}
    </div>
  );
}

// A teacher's or team member's portrait card on the About page: a square photo fading into the text, the
// name, role and the start of their bio, and their links and Share along the foot. Tapping the card
// opens a window with a larger photo and the whole bio.
export default function PersonCard({
  anchor,
  name,
  imageUrl,
  role,
  bio,
  links,
  since,
}: PersonCardProps) {
  const [open, setOpen] = useState(false);
  const sinceLine = since ? `With us since ${since}` : "";

  return (
    <li id={anchor} className={styles.person}>
      <Photo
        name={name}
        imageUrl={imageUrl}
        sizes="(min-width: 640px) 272px, 50vw"
        className={styles.media}
      />
      <div className={styles.body}>
        <h3 className={styles.name}>
          {/* Stretched over the photo and text, so the whole card opens it; the foot's buttons sit above it. */}
          <button
            type="button"
            className={styles.opener}
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
          >
            {name}
            <span className="sr-only">, read more</span>
          </button>
        </h3>
        {role && <p className={styles.role}>{role}</p>}
        {sinceLine && <p className={styles.since}>{sinceLine}</p>}
        {bio && <p className={styles.bio}>{bio}</p>}
      </div>
      <div className={styles.foot}>
        <CardLinks
          links={links}
          name={name}
          variant="icons"
          className={styles.links}
        />
        <ShareCard
          anchor={anchor}
          name={name}
          iconOnly
          className={styles.share}
        />
      </div>

      {/* Rendered on <body>: the card's hover lift (a transform) would otherwise trap the fixed window inside it. */}
      {open &&
        createPortal(
          <Modal
            onClose={() => setOpen(false)}
            className={styles.dialog}
            zIndex={LAYER.viewer}
          >
            <button
              type="button"
              className={styles.close}
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              <IconClose />
            </button>
            <div className={styles.dialogGrid}>
              <Photo
                name={name}
                imageUrl={imageUrl}
                sizes="(min-width: 768px) 300px, 90vw"
                className={styles.dialogMedia}
              />
              <div className={styles.dialogText}>
                <h3 className={styles.dialogName}>{name}</h3>
                {role && <p className={styles.role}>{role}</p>}
                {sinceLine && <p className={styles.since}>{sinceLine}</p>}
                {bio && <p className={styles.dialogBio}>{bio}</p>}
                <div className={styles.dialogFoot}>
                  <CardLinks links={links} name={name} />
                  <ShareCard anchor={anchor} name={name} />
                </div>
              </div>
            </div>
          </Modal>,
          document.body,
        )}
    </li>
  );
}
