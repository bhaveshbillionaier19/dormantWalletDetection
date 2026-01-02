import { useState } from 'react';
import { Settings, Power, Clock, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/services/api';
import type { User } from '@/types/database';

interface MonitoringControlsProps {
  user: User;
  onUpdate: (user: User) => void;
}

const dormancyOptions = [
  { value: '30', label: '30 days' },
  { value: '60', label: '60 days' },
  { value: '90', label: '90 days' },
  { value: '180', label: '180 days' },
  { value: '365', label: '1 year' },
];

export function MonitoringControls({ user, onUpdate }: MonitoringControlsProps) {
  const [isMonitored, setIsMonitored] = useState(user.is_monitored);
  const [threshold, setThreshold] = useState(user.dormancy_threshold_days.toString());
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const hasChanges =
    isMonitored !== user.is_monitored ||
    parseInt(threshold) !== user.dormancy_threshold_days;

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await api.updateSettings({
        is_monitored: isMonitored,
        dormancy_threshold_days: parseInt(threshold),
      });

      if (response.error) {
        throw new Error(response.error);
      }

      if (response.data) {
        onUpdate(response.data);
        toast({
          title: 'Settings saved',
          description: 'Your monitoring preferences have been updated.',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to save settings. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-foreground">
          <Settings className="h-5 w-5 text-primary" />
          Monitoring Settings
        </CardTitle>
        <CardDescription>
          Configure your wallet monitoring preferences
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Monitoring Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`rounded-full p-2 ${isMonitored ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
              <Power className="h-4 w-4" />
            </div>
            <div>
              <Label htmlFor="monitoring" className="text-sm font-medium text-foreground">
                Enable Monitoring
              </Label>
              <p className="text-xs text-muted-foreground">
                Receive alerts when dormant wallet activity is detected
              </p>
            </div>
          </div>
          <Switch
            id="monitoring"
            checked={isMonitored}
            onCheckedChange={setIsMonitored}
          />
        </div>

        {/* Dormancy Threshold */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-accent" />
            <Label className="text-sm font-medium text-foreground">
              Dormancy Threshold
            </Label>
          </div>
          <Select value={threshold} onValueChange={setThreshold}>
            <SelectTrigger className="w-full border-border bg-secondary/50">
              <SelectValue placeholder="Select threshold" />
            </SelectTrigger>
            <SelectContent>
              {dormancyOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Alert me if my wallet becomes active after being dormant for this period
          </p>
        </div>

        {/* Save Button */}
        {hasChanges && (
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
