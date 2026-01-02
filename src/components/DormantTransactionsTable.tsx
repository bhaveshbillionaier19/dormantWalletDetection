import { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, AlertCircle, ExternalLink, RefreshCw, Loader2, Moon, ArrowUpDown } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { api } from '@/services/api';
import type { Alert } from '@/types/database';

const riskConfig = {
  LOW: {
    color: 'bg-primary/20 text-primary border-primary/30',
    badgeVariant: 'outline' as const,
    icon: CheckCircle,
    label: 'Low',
  },
  MEDIUM: {
    color: 'bg-[hsl(var(--glow-warning))]/20 text-[hsl(var(--glow-warning))] border-[hsl(var(--glow-warning))]/30',
    badgeVariant: 'outline' as const,
    icon: AlertCircle,
    label: 'Medium',
  },
  HIGH: {
    color: 'bg-destructive/20 text-destructive border-destructive/30',
    badgeVariant: 'outline' as const,
    icon: AlertTriangle,
    label: 'High',
  },
};

type SortField = 'created_at' | 'risk_level' | 'wallet_address';
type SortOrder = 'asc' | 'desc';

export function DormantTransactionsTable() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const fetchAlerts = async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const response = await api.getAlerts();
      if (response.error) {
        throw new Error(response.error);
      }
      setAlerts(response.data || []);
    } catch (err) {
      setError('Failed to load transactions');
      console.error('Error fetching alerts:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const truncateHash = (hash: string) => {
    return `${hash.slice(0, 8)}...${hash.slice(-6)}`;
  };

  const truncateAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const sortedAlerts = [...alerts].sort((a, b) => {
    let comparison = 0;
    
    switch (sortField) {
      case 'created_at':
        comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        break;
      case 'risk_level':
        const riskOrder = { HIGH: 3, MEDIUM: 2, LOW: 1 };
        comparison = (riskOrder[a.risk_level || 'LOW'] || 0) - (riskOrder[b.risk_level || 'LOW'] || 0);
        break;
      case 'wallet_address':
        comparison = a.wallet_address.localeCompare(b.wallet_address);
        break;
    }
    
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const riskStats = {
    high: alerts.filter(a => a.risk_level === 'HIGH').length,
    medium: alerts.filter(a => a.risk_level === 'MEDIUM').length,
    low: alerts.filter(a => a.risk_level === 'LOW').length,
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Moon className="h-5 w-5 text-primary" />
              Dormant Account Transactions
            </CardTitle>
            <CardDescription>
              Transactions detected from accounts that exceeded dormancy threshold
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchAlerts(true)}
              disabled={isRefreshing}
              className="gap-2 border-border"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Loader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">Loading transactions...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-destructive">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchAlerts()}
              className="mt-4"
            >
              Try Again
            </Button>
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Moon className="mb-4 h-12 w-12 text-primary/50" />
            <p className="font-medium text-foreground">No dormant transactions detected</p>
            <p className="mt-1 text-sm text-muted-foreground">
              When a dormant account initiates a transaction, it will appear here.
            </p>
          </div>
        ) : (
          <TooltipProvider>
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-border">
                    <TableHead>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-auto p-0 font-medium text-muted-foreground hover:text-foreground"
                        onClick={() => handleSort('created_at')}
                      >
                        Date/Time
                        <ArrowUpDown className="ml-1 h-3 w-3" />
                      </Button>
                    </TableHead>
                    <TableHead>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-auto p-0 font-medium text-muted-foreground hover:text-foreground"
                        onClick={() => handleSort('wallet_address')}
                      >
                        Wallet
                        <ArrowUpDown className="ml-1 h-3 w-3" />
                      </Button>
                    </TableHead>
                    <TableHead>Transaction</TableHead>
                    <TableHead>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-auto p-0 font-medium text-muted-foreground hover:text-foreground"
                        onClick={() => handleSort('risk_level')}
                      >
                        Risk
                        <ArrowUpDown className="ml-1 h-3 w-3" />
                      </Button>
                    </TableHead>
                    <TableHead className="hidden lg:table-cell">AI Analysis</TableHead>
                    <TableHead className="hidden md:table-cell">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedAlerts.map((alert) => {
                    const config = alert.risk_level ? riskConfig[alert.risk_level] : riskConfig.MEDIUM;
                    const Icon = config.icon;
                    
                    return (
                      <TableRow key={alert.id} className="border-border hover:bg-secondary/30">
                        <TableCell className="font-medium">
                          <div className="flex flex-col">
                            <span className="text-sm text-foreground">
                              {new Date(alert.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(alert.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <code className="rounded bg-secondary/50 px-2 py-1 font-mono text-xs text-foreground cursor-help">
                                {truncateAddress(alert.wallet_address)}
                              </code>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="font-mono text-xs">{alert.wallet_address}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <code className="font-mono text-xs text-muted-foreground cursor-help">
                                  {truncateHash(alert.tx_hash)}
                                </code>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="font-mono text-xs">{alert.tx_hash}</p>
                              </TooltipContent>
                            </Tooltip>
                            <a
                              href={`https://etherscan.io/tx/${alert.tx_hash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:text-primary/80 transition-colors"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`${config.color} gap-1`}>
                            <Icon className="h-3 w-3" />
                            {config.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell max-w-xs">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <p className="text-sm text-muted-foreground truncate cursor-help">
                                {alert.explanation || 'No analysis available'}
                              </p>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm">
                              <p className="text-sm">{alert.explanation || 'No analysis available'}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {alert.suggested_action ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="text-xs text-primary cursor-help underline-offset-2 hover:underline">
                                  View Action
                                </span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-sm">
                                <p className="text-sm">{alert.suggested_action}</p>
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </TooltipProvider>
        )}
      </CardContent>
    </Card>
  );
}
