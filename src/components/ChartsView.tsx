import React from 'react';
import { ThemeMode } from '../hooks/useTheme';
import { ActivityIndexItem, Bank } from '../types/activity';
import { ChartBankTop } from './ChartBankTop';
import { ChartMonthlyTrend } from './ChartMonthlyTrend';
import { ChartTypeDonut } from './ChartTypeDonut';

interface ChartsViewProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
  theme: ThemeMode;
}

const ChartsView: React.FC<ChartsViewProps> = ({ activities, banks, theme }) => (
  <div className="space-y-5">
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ChartTypeDonut activities={activities} theme={theme} />
      <ChartBankTop activities={activities} banks={banks} theme={theme} />
    </div>
    <ChartMonthlyTrend activities={activities} theme={theme} />
  </div>
);

export default ChartsView;
