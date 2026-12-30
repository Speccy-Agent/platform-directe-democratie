import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/comotie-api/client';
import { toast } from 'sonner';

export interface SiteImage {
  id: string;
  name: string;
  display_name: string;
  file_path: string;
  file_size?: number;
  mime_type: string;
  is_active: boolean;
  image_type: 'homepage_hero' | 'auth_background';
  uploaded_at: string;
  uploaded_by?: string;
}

export const useSiteImages = () => {
  const [images, setImages] = useState<SiteImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fetchImages = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('site_images')
        .select('*')
        .order('uploaded_at', { ascending: false });

      if (error) throw error;
      setImages((data || []) as SiteImage[]);
    } catch (error) {
      console.error('Error fetching images:', error);
      toast.error('Fout bij ophalen van afbeeldingen');
    } finally {
      setLoading(false);
    }
  };

  const uploadImage = async (
    file: File, 
    displayName: string, 
    imageType: 'homepage_hero' | 'auth_background'
  ) => {
    setUploading(true);
    try {
      // Generate unique filename
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `${imageType}/${fileName}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from('site-images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Get the public URL
      const { data: { publicUrl } } = supabase.storage
        .from('site-images')
        .getPublicUrl(filePath);

      // Save to database
      const { data, error: dbError } = await supabase
        .from('site_images')
        .insert([
          {
            name: fileName,
            display_name: displayName,
            file_path: publicUrl,
            file_size: file.size,
            mime_type: file.type,
            image_type: imageType,
            is_active: false
          }
        ])
        .select()
        .single();

      if (dbError) throw dbError;

      setImages(prev => [data as SiteImage, ...prev]);
      toast.success('Afbeelding succesvol geüpload');
      return data;
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error('Fout bij uploaden van afbeelding');
      throw error;
    } finally {
      setUploading(false);
    }
  };

  const setActiveImage = async (imageId: string, imageType: 'homepage_hero' | 'auth_background') => {
    try {
      // First, deactivate all images of this type
      await supabase
        .from('site_images')
        .update({ is_active: false })
        .eq('image_type', imageType);

      // Then activate the selected image
      const { error } = await supabase
        .from('site_images')
        .update({ is_active: true })
        .eq('id', imageId);

      if (error) throw error;

      // Update local state
      setImages(prev => prev.map(img => ({
        ...img,
        is_active: img.image_type === imageType ? img.id === imageId : img.is_active
      })));

      toast.success('Actieve afbeelding bijgewerkt');
    } catch (error) {
      console.error('Error setting active image:', error);
      toast.error('Fout bij instellen van actieve afbeelding');
    }
  };

  const deleteImage = async (imageId: string, filePath: string) => {
    try {
      // Extract filename from URL for storage deletion
      const fileName = filePath.split('/').pop();
      if (fileName) {
        const storagePath = filePath.includes('homepage_hero') 
          ? `homepage_hero/${fileName}` 
          : `auth_background/${fileName}`;
        
        await supabase.storage
          .from('site-images')
          .remove([storagePath]);
      }

      // Delete from database
      const { error } = await supabase
        .from('site_images')
        .delete()
        .eq('id', imageId);

      if (error) throw error;

      setImages(prev => prev.filter(img => img.id !== imageId));
      toast.success('Afbeelding verwijderd');
    } catch (error) {
      console.error('Error deleting image:', error);
      toast.error('Fout bij verwijderen van afbeelding');
    }
  };

  const getActiveImage = (imageType: 'homepage_hero' | 'auth_background') => {
    return images.find(img => img.image_type === imageType && img.is_active);
  };

  useEffect(() => {
    fetchImages();
  }, []);

  return {
    images,
    loading,
    uploading,
    uploadImage,
    setActiveImage,
    deleteImage,
    getActiveImage,
    refetch: fetchImages
  };
};