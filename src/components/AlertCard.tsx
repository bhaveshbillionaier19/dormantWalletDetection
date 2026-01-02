import { AlertTriangle, CheckCircle, AlertCircle, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Alert } from '@/types/database';

interface AlertCardProps {
  alert: Alert;
}

const riskConfig = {
  LOW: {
    color: 'bg-primary/20 text-primary border-primary/30',
    icon: CheckCircle,
    label: 'Low Risk',
  },
  MEDIUM: {
    color: 'bg-[hsl(var(--glow-warning))]/20 text-[hsl(var(--glow-warning))] border-[hsl(var(--glow-warning))]/30',
    icon: AlertCircle,
    label: 'Medium Risk',
  },
  HIGH: {
    color: 'bg-destructive/20 text-destructive border-destructive/30',
    icon: AlertTriangle,
    label: 'High Risk',
  },
};

export function AlertCard({ alert }: AlertCardProps) {
  const config = alert.risk_level ? riskConfig[alert.risk_level] : riskConfig.MEDIUM;
  const Icon = config.icon;

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const truncateTxHash = (hash: string) => {
    return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
  };

  return (
    <Card className="border-border bg-card transition-all hover:border-primary/30">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`rounded-full p-2 ${config.color}`}>
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base font-medium text-foreground">
                Transaction Detected
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {formatDate(alert.created_at)}
              </p>
            </div>
          </div>
          <Badge variant="outline" className={config.color}>
            {config.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Transaction Hash */}
        <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2">
          <span className="text-xs text-muted-foreground">TX:</span>
          <code className="flex-1 font-mono text-xs text-foreground">
            {truncateTxHash(alert.tx_hash)}
          </code>
          <a
            href={`https://etherscan.io/tx/${alert.tx_hash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-primary/80"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* AI Explanation */}
        {alert.explanation && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">AI Analysis</p>
            <p className="text-sm leading-relaxed text-foreground">
              {alert.explanation}
            </p>
          </div>
        )}

        {/* Suggested Action */}
        {alert.suggested_action && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
            <p className="text-xs font-medium text-primary">Suggested Action</p>
            <p className="mt-1 text-sm text-foreground">
              {alert.suggested_action}
            </p>
          </div>
        )}

        {/* Confidence Score */}
        {alert.risk_score !== null && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Confidence Score</span>
            <span className="font-mono">{(alert.risk_score * 100).toFixed(0)}%</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
