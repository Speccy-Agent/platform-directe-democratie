import React from 'react';
import { Button } from '@/components/ui/button';
import { MessageCircle, Reply } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PolderEyebrow } from '@/components/polder/Polder';

const CommentsSection = () => {
  const recentComments = [
    {
      id: 1,
      author: "Maria van den Berg",
      motionTitle: "Gratis energiebesparende maatregelen voor huishoudens met laag inkomen",
      motionId: "1",
      date: "2u",
      comment: "Eindelijk een voorstel dat echt helpt! Dit zou een enorm verschil maken voor veel gezinnen in onze wijk.",
      likes: 23
    },
    {
      id: 2,
      author: "PietjeP",
      motionTitle: "Uitbreiding openbaar vervoer naar buitenwijken",
      motionId: "2",
      date: "4u",
      comment: "Als dagelijkse forens zou dit mijn leven zoveel makkelijker maken. De huidige verbinding is niet toereikend.",
      likes: 18
    },
    {
      id: 3,
      author: "Sandra Jansen",
      motionTitle: "Meer groen in het stadscentrum",
      motionId: "3",
      date: "6u",
      comment: "Prachtig initiatief! Het centrum voelt nu zo kaal aan. Meer groen zou beter zijn voor milieu én luchtkwaliteit.",
      likes: 31
    },
    {
      id: 4,
      author: "TechGuru2024",
      motionTitle: "Digitalisering gemeentediensten",
      motionId: "4",
      date: "8u",
      comment: "Over tijd! Andere gemeenten zijn al jaren vooruit. Online diensten zouden zoveel tijd besparen.",
      likes: 12
    },
    {
      id: 5,
      author: "Fietser040",
      motionTitle: "Veiligere fietspaden in de binnenstad",
      motionId: "5",
      date: "12u",
      comment: "Als dagelijkse fietser kan ik dit alleen maar toejuichen. De Hoofdstraat is echt gevaarlijk geworden.",
      likes: 27
    },
    {
      id: 6,
      author: "EcoWarrior",
      motionTitle: "Gratis energiebesparende maatregelen voor huishoudens met laag inkomen",
      motionId: "1",
      date: "1d",
      comment: "Uitstekend voorstel! Dit helpt gezinnen financieel én draagt bij aan onze klimaatdoelstellingen.",
      likes: 28
    }
  ];

  return (
    <section className="mx-auto max-w-[1240px] px-6 py-12">
      <div className="mb-8">
        <PolderEyebrow>Wat anderen zeggen</PolderEyebrow>
        <h2 className="mt-2 font-display text-[27px] font-semibold tracking-[-0.02em] text-ink">
          Recente populaire reacties
        </h2>
        <p className="mt-1 text-[14.5px] text-ink2">
          Zie wat andere inwoners zeggen over actuele moties
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {recentComments.map((comment) => (
          <div
            key={comment.id}
            className="rounded-[18px] border border-rule bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(10,20,25,0.08)]"
          >
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-sm font-semibold text-ink">{comment.author}</h4>
                  <Link
                    to={`/moties/${comment.motionId}`}
                    className="mt-0.5 block cursor-pointer truncate text-xs text-petrol hover:underline"
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    {comment.motionTitle}
                  </Link>
                </div>
                <span className="shrink-0 text-xs text-ink3">{comment.date}</span>
              </div>

              <p className="mb-3 mt-3 line-clamp-3 text-sm leading-relaxed text-ink2">
                {comment.comment}
              </p>

              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1 text-xs text-ink3">
                  <MessageCircle className="h-3 w-3" />
                  <span>{comment.likes}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex h-6 items-center space-x-1 rounded-full px-2 text-xs text-ink2 hover:text-petrol"
                >
                  <Reply className="h-3 w-3" />
                  <span>Reageer</span>
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default CommentsSection;
