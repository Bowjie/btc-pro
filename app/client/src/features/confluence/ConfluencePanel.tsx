import styles from './ConfluencePanel.module.css';
import { ContextNotes } from './ContextNotes';
import { selectReadings, selectReady } from './confluence-selectors';
import { Tally } from './Tally';
import { useConfluenceSelector } from './useConfluenceSelector';

export function ConfluencePanel() {
  const ready = useConfluenceSelector(selectReady);
  const readings = useConfluenceSelector(selectReadings);
  if (!ready) return null;
  return (
    <section className={styles.panel} aria-label="Confluence" data-component="features/confluence/ConfluencePanel">
      <Tally title={`Trend & Momentum · ${readings.timeframe}`} tally={readings.tallies['trend-momentum']} />
      <Tally title="Cycle Valuation" tally={readings.tallies['cycle-valuation']}>
        The same on every timeframe. Here bullish means historically cheap and bearish means historically overheated.
      </Tally>
      <ContextNotes timeframe={readings.timeframe} notes={readings.notes} />
    </section>
  );
}
