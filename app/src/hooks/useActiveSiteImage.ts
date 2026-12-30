import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/comotie-api/client';

export const useActiveSiteImage = (imageType: 'homepage_hero' | 'auth_background') => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActiveImage = async () => {
      try {
        const { data, error } = await supabase
          .from('site_images')
          .select('file_path')
          .eq('image_type', imageType)
          .eq('is_active', true)
          .single();

        if (error) {
          // If no active image found, just set null
          console.log(`No active ${imageType} image found`);
          setImageUrl(null);
        } else {
          setImageUrl(data.file_path);
        }
      } catch (error) {
        console.error(`Error fetching ${imageType} image:`, error);
        setImageUrl(null);
      } finally {
        setLoading(false);
      }
    };

    fetchActiveImage();

    // De afbeelding kan door een beheerder worden gewisseld. Vroeger gebeurde
    // dat via een realtime-kanaal; nu draait alle data op de eigen API,
    // dus pollen we de afbeelding.
    const interval = setInterval(fetchActiveImage, 30000);

    return () => {
      clearInterval(interval);
    };
  }, [imageType]);

  return { imageUrl, loading };
};