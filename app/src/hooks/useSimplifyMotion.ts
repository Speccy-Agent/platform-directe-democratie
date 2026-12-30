import { useState } from 'react';
import { supabase } from '@/integrations/comotie-api/client';
import { toast } from 'sonner';

interface Motion {
  id: string;
  title: string;
  category: string;
  full_description: string;
  simplified_description?: string;
}

export const useSimplifyMotion = () => {
  const [loading, setLoading] = useState(false);
  const [simplifiedText, setSimplifiedText] = useState<string | null>(null);

  const simplifyMotion = async (motion: Motion) => {
    // Check if we already have a simplified version
    if (motion.simplified_description) {
      setSimplifiedText(motion.simplified_description);
      return motion.simplified_description;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('simplify-motion-text', {
        body: {
          motionId: motion.id,
          fullDescription: motion.full_description,
          title: motion.title,
          category: motion.category,
        },
      });

      if (error) {
        console.error('Error simplifying motion:', error);
        toast.error('Kon de tekst niet vereenvoudigen. Probeer het later opnieuw.');
        return null;
      }

      if (data?.simplifiedText) {
        setSimplifiedText(data.simplifiedText);
        if (data.cached) {
          toast.success('Vereenvoudigde versie geladen');
        } else {
          toast.success('Burger-vriendelijke versie gegenereerd!');
        }
        return data.simplifiedText;
      }

      return null;
    } catch (error) {
      console.error('Error calling simplify function:', error);
      toast.error('Er ging iets mis bij het vereenvoudigen van de tekst');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const clearSimplifiedText = () => {
    setSimplifiedText(null);
  };

  return {
    simplifyMotion,
    clearSimplifiedText,
    loading,
    simplifiedText,
  };
};