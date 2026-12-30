
import React from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';

interface ErrorStateProps {
  error: Error | unknown;
}

const ErrorState = ({ error }: ErrorStateProps) => {
  return (
    <div className="text-center py-12">
      <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
      <h3 className="text-lg font-semibold mb-2">Er is een fout opgetreden</h3>
      <p className="text-muted-foreground mb-4">
        {error instanceof Error ? error.message : 'Er is een fout opgetreden bij het laden van de moties.'}
      </p>
      <Button onClick={() => window.location.reload()}>
        Probeer opnieuw
      </Button>
    </div>
  );
};

export default ErrorState;
