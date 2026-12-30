
import React from 'react';
import { FileText } from 'lucide-react';

const EmptyState = () => {
  return (
    <div className="text-center py-12">
      <FileText className="w-16 h-16 text-ink3 mx-auto mb-4" />
      <h3 className="text-lg font-semibold mb-2">Geen moties gevonden</h3>
      <p className="text-muted-foreground">Probeer je zoekopdracht aan te passen of verander de filters.</p>
    </div>
  );
};

export default EmptyState;
