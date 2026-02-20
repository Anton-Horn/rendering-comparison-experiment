import { VARIANTS } from '../types';
import { getRawMetricValues, getSampleSizeByVariant } from '../data';
import { formatSampleSizeSubtitle } from '../utils';
import { calculateCohenD } from '../../lighthouse/statistical-tests';
export const effectSizeForestSpec = {
    fileName: 'effect-size-forest.png',
    async render({ browser, ctx, theme, renderCustomCanvas }) {
        const comparison = ctx.comparisons.find(entry => entry.metric === 'lcp' && entry.networkProfile === ctx.primaryNetwork);
        if (!comparison) {
            return;
        }
        const winner = comparison.winner;
        const entries = VARIANTS
            .filter(variant => variant !== winner)
            .map(variant => {
            const group1 = getRawMetricValues(ctx.rawResults, winner, 'lcp', ctx.primaryNetwork);
            const group2 = getRawMetricValues(ctx.rawResults, variant, 'lcp', ctx.primaryNetwork);
            const d = calculateCohenD(group1, group2);
            const n1 = group1.length;
            const n2 = group2.length;
            const denom = n1 + n2 - 2;
            const se = (n1 > 0 && n2 > 0 && denom > 0)
                ? Math.sqrt((n1 + n2) / (n1 * n2) + (d * d) / (2 * denom))
                : 0;
            const ciLow = d - 1.96 * se;
            const ciHigh = d + 1.96 * se;
            return {
                label: `${variant.toUpperCase()} vs ${winner.toUpperCase()}`,
                d,
                ciLow,
                ciHigh
            };
        });
        const sampleSizes = getSampleSizeByVariant(ctx.rawResults, ctx.primaryNetwork);
        const subtitle = `${formatSampleSizeSubtitle(sampleSizes, [...VARIANTS])} | network=${ctx.primaryNetwork}`;
        const forestScript = `
      const canvas = document.getElementById('chart');
      const ctx = canvas.getContext('2d');
      const entries = ${JSON.stringify(entries)};
      const subtitle = ${JSON.stringify(subtitle)};

      const theme = {
        text: ${JSON.stringify(theme.textColor)},
        subtitle: ${JSON.stringify(theme.subtitleColor)},
        font: ${JSON.stringify(theme.fontFamily)}
      };

      function calculateLayout() {
        const maxLabel = Math.max(...entries.map(entry => entry.label.length), 10);
        const left = Math.max(140, maxLabel * 7 + 24);
        const top = 80;
        const right = 40;
        const bottom = 40;
        return { padding: { top, right, bottom, left } };
      }

      const layout = calculateLayout();
      const padding = layout.padding;
      const plotWidth = canvas.width - padding.left - padding.right;
      const plotHeight = canvas.height - padding.top - padding.bottom;
      const rowHeight = plotHeight / entries.length;

      const min = Math.min(...entries.map(entry => entry.ciLow), -1);
      const max = Math.max(...entries.map(entry => entry.ciHigh), 1);

      function xPos(value) {
        return padding.left + ((value - min) / (max - min || 1)) * plotWidth;
      }

      ctx.fillStyle = theme.text;
      ctx.font = '16px ' + theme.font;
      ctx.fillText('Effect Size Forest Plot (LCP)', padding.left, 30);
      ctx.fillStyle = theme.subtitle;
      ctx.font = '12px ' + theme.font;
      ctx.fillText(subtitle, padding.left, 50);

      const zeroX = xPos(0);
      ctx.strokeStyle = '#7f8c8d';
      ctx.beginPath();
      ctx.moveTo(zeroX, padding.top - 10);
      ctx.lineTo(zeroX, padding.top + plotHeight + 10);
      ctx.stroke();

      const thresholds = [
        { label: 'Small', value: 0.2, color: '#f39c12' },
        { label: 'Medium', value: 0.5, color: '#e67e22' },
        { label: 'Large', value: 0.8, color: '#e74c3c' }
      ];

      thresholds.forEach(threshold => {
        const x = xPos(threshold.value);
        ctx.save();
        ctx.strokeStyle = threshold.color;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(x, padding.top - 10);
        ctx.lineTo(x, padding.top + plotHeight + 10);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = threshold.color;
        ctx.font = '11px ' + theme.font;
        ctx.fillText(threshold.label, x + 4, padding.top - 16);
        ctx.restore();
      });

      entries.forEach((entry, index) => {
        const y = padding.top + index * rowHeight + rowHeight / 2;
        ctx.fillStyle = theme.text;
        ctx.font = '12px ' + theme.font;
        ctx.fillText(entry.label, 10, y + 4);

        ctx.strokeStyle = ${JSON.stringify(theme.colors.rsc)};
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xPos(entry.ciLow), y);
        ctx.lineTo(xPos(entry.ciHigh), y);
        ctx.stroke();

        ctx.fillStyle = ${JSON.stringify(theme.colors.rsc)};
        ctx.beginPath();
        ctx.arc(xPos(entry.d), y, 4, 0, Math.PI * 2);
        ctx.fill();
      });
    `;
        await renderCustomCanvas(browser, 'effect-size-forest.png', forestScript);
    }
};
