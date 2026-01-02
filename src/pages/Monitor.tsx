import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Shield, 
  Moon, 
  AlertTriangle, 
  CheckCircle, 
  AlertCircle, 
  ExternalLink, 
  RefreshCw, 
  Loader2,
  Wallet,
  Eye,
  ArrowUpDown
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

interface MonitoredWallet {
  id: number;
  wallet_address: string;
  dormancy_threshold_days: number;
  last_active_at: string;
  is_monitored: boolean;
}

interface Alert {
  id: number;
  wallet_address: string;
  tx_hash: string;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  risk_score: number | null;
  explanation: string | null;
  suggested_action: string | null;
  created_at: string;
}

const riskConfig = {
  LOW: {
    color: 'bg-primary/20 text-primary border-primary/30',
    icon: CheckCircle,
    label: 'Low',
  },
  MEDIUM: {
    color: 'bg-[hsl(var(--glow-warning))]/20 text-[hsl(var(--glow-warning))] border-[hsl(var(--glow-warning))]/30',
    icon: AlertCircle,
    label: 'Medium',
  },
  HIGH: {
    color: 'bg-destructive/20 text-destructive border-destructive/30',
    icon: AlertTriangle,
    label: 'High',
  },
};

type SortField = 'created_at' | 'risk_level' | 'wallet_address';
type SortOrder = 'asc' | 'desc';

export default function Monitor() {
  const [wallets, setWallets] = useState<MonitoredWallet[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const fetchData = async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    }
    setError(null);

    try {
      // Fetch all monitored wallets
      const walletsRes = await fetch(`${API_BASE_URL}/public/wallets`);
      if (walletsRes.ok) {
        const walletsData = await walletsRes.json();
        setWallets(walletsData);
      }

      // Fetch all alerts
      const alertsRes = await fetch(`${API_BASE_URL}/public/alerts`);
      if (alertsRes.ok) {
        const alertsData = await alertsRes.json();
        setAlerts(alertsData);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Failed to load monitoring data');
    } finally {
      setIsLoadingWallets(false);
      setIsLoadingAlerts(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(() => {
      fetchData(true);
    }, 30000);

    return () => clearInterval(interval);
  }, []);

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

  const truncateHash = (hash: string) => `${hash.slice(0, 8)}...${hash.slice(-6)}`;

  const calculateDormancy = (lastActiveAt: string) => {
    const days = Math.floor((Date.now() - new Date(lastActiveAt).getTime()) / (1000 * 60 * 60 * 24));
    return days;
  };

  return (
    <main className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <Shield className="h-8 w-8 text-primary" />
            <span className="font-display text-xl font-bold text-foreground">
              Dormant Guardian
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="gap-2 border-primary/30 bg-primary/10 text-primary">
              <Eye className="h-3 w-3" />
              Public Monitor
            </Badge>
            <Link to="/">
              <Button variant="outline" size="sm" className="border-border">
                Home
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="container mx-auto px-4 pt-24 pb-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="mb-2 font-display text-3xl font-bold text-foreground">
            Dormant Wallet Monitor
          </h1>
          <p className="text-muted-foreground">
            Real-time monitoring of all registered wallets. Alerts trigger when dormant accounts become active.
          </p>
        </div>

        {/* Stats */}
        <div className="mb-8 grid gap-4 md:grid-cols-3">
          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Monitored Wallets
              </CardTitle>
              <Wallet className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-foreground">
                {wallets.filter(w => w.is_monitored).length}
              </span>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Alerts
              </CardTitle>
              <AlertTriangle className="h-4 w-4 text-[hsl(var(--glow-warning))]" />
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-foreground">{alerts.length}</span>
            </CardContent>
          </Card>


          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Auto-Refresh
              </CardTitle>
              <RefreshCw className={`h-4 w-4 text-primary ${isRefreshing ? 'animate-spin' : ''}`} />
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-primary">30s</span>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="alerts" className="w-full">
          <div className="flex items-center justify-between mb-4">
            <TabsList className="bg-secondary/50 border border-border">
              <TabsTrigger value="alerts" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <AlertTriangle className="h-4 w-4" />
                Dormant Alerts
              </TabsTrigger>
              <TabsTrigger value="wallets" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Wallet className="h-4 w-4" />
                Monitored Wallets
              </TabsTrigger>
            </TabsList>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className="gap-2 border-border"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {/* Alerts Tab */}
          <TabsContent value="alerts">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <Moon className="h-5 w-5 text-primary" />
                  Dormant Account Activity
                </CardTitle>
                <CardDescription>
                  Transactions detected from accounts that exceeded their dormancy threshold
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingAlerts ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Loader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
                    <p className="text-muted-foreground">Loading alerts...</p>
                  </div>
                ) : error ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <p className="text-destructive">{error}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fetchData()}
                      className="mt-4"
                    >
                      Try Again
                    </Button>
                  </div>
                ) : alerts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Moon className="mb-4 h-12 w-12 text-primary/50" />
                    <p className="font-medium text-foreground">No dormant activity detected</p>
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
                                        {alert.wallet_address}
                                      </code>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p className="font-mono text-xs">{alert.wallet_address}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <code className="font-mono text-xs text-muted-foreground">
                                      {truncateHash(alert.tx_hash)}
                                    </code>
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
          </TabsContent>

          {/* Wallets Tab */}
          <TabsContent value="wallets">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <Wallet className="h-5 w-5 text-primary" />
                  Registered Wallets
                </CardTitle>
                <CardDescription>
                  All wallets currently being monitored for dormant activity
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingWallets ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Loader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
                    <p className="text-muted-foreground">Loading wallets...</p>
                  </div>
                ) : wallets.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Wallet className="mb-4 h-12 w-12 text-primary/50" />
                    <p className="font-medium text-foreground">No wallets registered</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Connect your wallet to start monitoring.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-border">
                          <TableHead>Wallet Address</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Threshold</TableHead>
                          <TableHead>Days Dormant</TableHead>
                          <TableHead>Last Active</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {wallets.map((wallet) => {
                          const dormancyDays = calculateDormancy(wallet.last_active_at);
                          const isOverThreshold = dormancyDays > wallet.dormancy_threshold_days;
                          
                          return (
                            <TableRow key={wallet.id} className="border-border hover:bg-secondary/30">
                              <TableCell>
                                <code className="font-mono text-xs text-foreground">
                                  {wallet.wallet_address}
                                </code>
                              </TableCell>
                              <TableCell>
                                <Badge 
                                  variant="outline" 
                                  className={wallet.is_monitored 
                                    ? 'bg-primary/20 text-primary border-primary/30' 
                                    : 'bg-muted text-muted-foreground border-border'
                                  }
                                >
                                  {wallet.is_monitored ? 'Active' : 'Paused'}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm text-foreground">
                                  {wallet.dormancy_threshold_days} days
                                </span>
                              </TableCell>
                              <TableCell>
                                <Badge 
                                  variant="outline" 
                                  className={isOverThreshold 
                                    ? 'bg-destructive/20 text-destructive border-destructive/30' 
                                    : 'bg-primary/20 text-primary border-primary/30'
                                  }
                                >
                                  {dormancyDays} days
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm text-muted-foreground">
                                  {new Date(wallet.last_active_at).toLocaleDateString()}
                                </span>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
