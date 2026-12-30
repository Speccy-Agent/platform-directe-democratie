import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useMotionVotes } from '@/hooks/useMotionVotes';
import { supabase } from '@/integrations/comotie-api/client';
import { toast } from 'sonner';
import { showErrorToast } from '@/lib/apiError';
import { ThumbsUp, ThumbsDown, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import HoloSeal from '@/components/HoloSeal';

interface MotieVotingSectionProps {
  motionId: string;
  votingEnabled: boolean;
  /** De kleur van de categorie; de kaart krijgt dezelfde randkleur. */
  policyColor?: string;
}

/**
 * Het stemmenpaneel van een motie.
 *
 * Platformmoties en archiefmoties gebruiken allebei dit paneel, zodat de
 * rechterkolom van beide detailpagina's er hetzelfde uitziet.
 */
const MotieVotingSection = ({ motionId, votingEnabled, policyColor }: MotieVotingSectionProps) => {
  const { user, userProfile, canVote, canParticipate } = useAuth();
  const { data: votesData, refetch } = useMotionVotes(motionId);
  const [userVote, setUserVote] = useState<string | null>(null);
  const [isVoting, setIsVoting] = useState(false);

  useEffect(() => {
    if (user && votesData?.votes) {
      const existingVote = votesData.votes.find(vote => vote.user_id === user.id);
      setUserVote(existingVote ? existingVote.vote_type : null);
    }
  }, [user, votesData]);

  const handleVote = async (voteType: 'voor' | 'tegen') => {
    if (!user) {
      toast.error('Je moet ingelogd zijn om te stemmen');
      return;
    }

    if (!votingEnabled) {
      toast.error('Stemmen is uitgeschakeld voor deze motie');
      return;
    }

    if (!canVote()) {
      toast.error('Voltooi eerst je profiel om te kunnen stemmen (telefoonnummer, geboortedatum en akkoord voorwaarden vereist)');
      return;
    }

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om te stemmen. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.');
      return;
    }

    setIsVoting(true);

    try {
      // user_id wordt niet meegestuurd: de server leidt die af uit het token.
      // We gebruiken de eigen user_id alleen lokaal, om te weten of er al
      // een stem bestaat die vervangen moet worden.
      const { data: existingVote } = await supabase
        .from('motion_votes')
        .select('*')
        .eq('motion_id', motionId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingVote) {
        const { error } = await supabase
          .from('motion_votes')
          .update({ vote_type: voteType })
          .eq('id', existingVote.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('motion_votes')
          .insert({
            motion_id: motionId,
            vote_type: voteType
          });

        if (error) throw error;
      }

      setUserVote(voteType);
      refetch();
      toast.success(`Je hebt gestemd ${voteType}`);
    } catch (error) {
      console.error('Error voting:', error);
      showErrorToast(error, 'Fout bij het stemmen');
    } finally {
      setIsVoting(false);
    }
  };

  const removeVote = async () => {
    if (!user) return;

    setIsVoting(true);

    try {
      const { error } = await supabase
        .from('motion_votes')
        .delete()
        .eq('motion_id', motionId)
        .eq('user_id', user.id);

      if (error) throw error;

      setUserVote(null);
      refetch();
      toast.success('Je stem is ingetrokken');
    } catch (error) {
      console.error('Error removing vote:', error);
      showErrorToast(error, 'Fout bij het intrekken van stem');
    } finally {
      setIsVoting(false);
    }
  };

  const voorVotes = votesData?.votes?.filter(vote => vote.vote_type === 'voor').length || 0;
  const tegenVotes = votesData?.votes?.filter(vote => vote.vote_type === 'tegen').length || 0;
  const onthoudenVotes = votesData?.votes?.filter(vote => vote.vote_type === 'onthouden').length || 0;
  const totalVotes = voorVotes + tegenVotes + onthoudenVotes;

  const voorPercentage = totalVotes > 0 ? (voorVotes / totalVotes) * 100 : 0;
  const tegenPercentage = totalVotes > 0 ? (tegenVotes / totalVotes) * 100 : 0;

  const profielCompleet = canVote();

  return (
    <Card
      className="bg-card dark:bg-card mb-4"
      style={
        policyColor
          ? {
              borderLeft: `4px solid ${policyColor}`,
              borderTopLeftRadius: '0.5rem',
              borderBottomLeftRadius: '0.5rem',
            }
          : undefined
      }
    >
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Stemmen</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Verdeling van de stemmen */}
        <div className="space-y-2">
          <div className="w-full bg-gray-200 dark:bg-surface2 rounded-full h-2 overflow-hidden">
            <div className="h-full flex">
              <div
                className="bg-green-500 transition-all duration-300"
                style={{ width: `${voorPercentage}%`, minWidth: voorVotes > 0 ? '2px' : '0px' }}
              />
              <div
                className="bg-red-500 transition-all duration-300"
                style={{ width: `${tegenPercentage}%`, minWidth: tegenVotes > 0 ? '2px' : '0px' }}
              />
            </div>
          </div>

          <div className="flex justify-between text-xs">
            <span className="text-green-600 font-medium">Voor: {voorVotes}</span>
            <span className="text-red-600 font-medium">Tegen: {tegenVotes}</span>
          </div>

          {onthoudenVotes > 0 && (
            <div className="text-xs text-muted-foreground text-right">
              {onthoudenVotes} onthouden
            </div>
          )}
        </div>

        {!user ? (
          <p className="text-xs text-gray-500 text-center">
            <Link to="/auth" className="text-petrol hover:text-petrol2">
              Log in
            </Link>{' '}
            om te stemmen
          </p>
        ) : !votingEnabled ? (
          <p className="text-xs text-gray-500 text-center">
            Stemmen is uitgeschakeld voor deze motie
          </p>
        ) : !profielCompleet ? (
          <div className="text-center p-3 bg-amber-50 dark:bg-amber-950 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-xs text-amber-800 dark:text-amber-200 mb-2">
              Voltooi je profiel om te kunnen stemmen
            </p>
            <Button asChild size="sm">
              <Link to="/profiel">Profiel voltooien</Link>
            </Button>
          </div>
        ) : !canParticipate() ? (
          <div className="text-center p-3 bg-amber-50 dark:bg-amber-950 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-xs text-amber-800 dark:text-amber-200 mb-2">
              Bevestig je e-mailadres om te kunnen stemmen
            </p>
            <Button asChild size="sm">
              <Link to="/profiel">Bevestig je e-mailadres</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={() => handleVote('voor')}
                disabled={isVoting}
                variant={userVote === 'voor' ? 'default' : 'outline'}
                className={`text-xs py-2 ${
                  userVote === 'voor'
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'border-green-200 text-green-700 hover:bg-green-50'
                }`}
                size="sm"
              >
                <ThumbsUp className="w-3 h-3 mr-1" />
                Voor
              </Button>
              <Button
                onClick={() => handleVote('tegen')}
                disabled={isVoting}
                variant={userVote === 'tegen' ? 'default' : 'outline'}
                className={`text-xs py-2 ${
                  userVote === 'tegen'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'border-red-200 text-red-700 hover:bg-red-50'
                }`}
                size="sm"
              >
                <ThumbsDown className="w-3 h-3 mr-1" />
                Tegen
              </Button>
            </div>

            {userVote && (
              <Button
                onClick={removeVote}
                disabled={isVoting}
                variant="outline"
                className="w-full text-xs py-2"
                size="sm"
              >
                <X className="w-3 h-3 mr-1" />
                Stem intrekken
              </Button>
            )}
          </div>
        )}

        {/* Het stempelzegel: je stem is vastgelegd. */}
        {userVote && (
          <div className="flex flex-col items-center gap-2 pt-1">
            <HoloSeal width={200} />
            <p className="text-[11px] text-muted-foreground text-center">
              Je stem is vastgelegd
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MotieVotingSection;
