
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, Users, FileText, Building2 } from 'lucide-react';

const StatsSection = () => {
  const stats = [
    {
      title: "Actieve Moties",
      value: "247",
      change: "+12%",
      icon: FileText,
      color: "text-petrol"
    },
    {
      title: "Deelnemende Inwoners",
      value: "8,432",
      change: "+23%", 
      icon: Users,
      color: "text-green-600"
    },
    {
      title: "Aangesloten Gemeenten",
      value: "156",
      change: "+8%",
      icon: Building2,
      color: "text-purple-600"
    },
    {
      title: "Maandelijkse Groei",
      value: "34%",
      change: "+5%",
      icon: TrendingUp,
      color: "text-orange-600"
    }
  ];

  return (
    <section className="py-16 px-4 bg-muted/30">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            MotieBox in Cijfers
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Ontdek trends en patronen in de lokale democratie van Nederland
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <Card key={index}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.title}
                  </CardTitle>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
                  <p className="text-xs text-muted-foreground">
                    <span className="text-green-600">{stat.change}</span> t.o.v. vorige maand
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default StatsSection;
