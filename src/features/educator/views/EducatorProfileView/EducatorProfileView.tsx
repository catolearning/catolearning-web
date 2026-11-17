'use client';

import { useState, type FormEvent } from 'react';
import { assets } from '@/assets/assets';
import { useEducatorOverview, useUpdateEducatorProfile } from '@/features/educator/queries/overview';
import type { EducatorProfile } from '@/features/educator/types';
import { useImageUpload } from '@/features/media';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import ImageField from '@/shared/ui/ImageField';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import styles from './EducatorProfileView.module.css';

const BIO_MAX = 1500;

// The educator's own name, photo and bio, as students see them on their course pages and the About page.
export default function EducatorProfileView() {
  const overviewQuery = useEducatorOverview();
  return <QueryState queries={[overviewQuery]}>{(overview) => <ProfileForm profile={overview.profile} />}</QueryState>;
}

function ProfileForm({ profile }: { profile: EducatorProfile }) {
  const toast = useToast();
  const save = useUpdateEducatorProfile();
  const imageUpload = useImageUpload();
  const [name, setName] = useState(profile.name);
  const [imageUrl, setImageUrl] = useState(profile.imageUrl);
  const [bio, setBio] = useState(profile.bio);
  const changed = name !== profile.name || imageUrl !== profile.imageUrl || bio !== profile.bio;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      // No photo is saved as empty; the generic avatar shows instead.
      await save.mutateAsync({ name: name.trim(), imageUrl: imageUrl === assets.default_avatar ? '' : imageUrl, bio: bio.trim() });
      toast.success('Profile saved. Your course pages show it now.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Couldn’t save your profile');
    }
  };

  return (
    <form onSubmit={onSubmit} className={styles.page}>
      <Card as="section" padding="md" className={styles.card}>
        <p className={styles.lead}>Students see this on your course pages and on the About page, so a clear photo and a few lines about how you teach help.</p>
        <FormField label="Photo" hint="A square photo of your face works best. You can crop it after choosing it.">
          <ImageField
            value={imageUrl}
            onChange={setImageUrl}
            upload={async (file) => (await imageUpload.mutateAsync(file)).url}
            shape="round"
            crop={{ aspect: 1, width: 600 }}
          />
        </FormField>
        <FormField label="Name" hint="As students should see it, with a title if you use one (Dr., Prof.).">
          <Input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Bio" hint={`${bio.length} / ${BIO_MAX}. Your qualifications, what you teach, and for how long.`}>
          <Textarea rows={6} maxLength={BIO_MAX} value={bio} onChange={(e) => setBio(e.target.value)} />
        </FormField>
      </Card>
      <div className={styles.actions}>
        <Button type="submit" disabled={!changed || save.isPending || !name.trim()}>
          {save.isPending ? 'Saving…' : 'Save profile'}
        </Button>
        {changed && (
          <Button
            variant="ghost"
            onClick={() => {
              setName(profile.name);
              setImageUrl(profile.imageUrl);
              setBio(profile.bio);
            }}
          >
            Undo changes
          </Button>
        )}
      </div>
    </form>
  );
}
