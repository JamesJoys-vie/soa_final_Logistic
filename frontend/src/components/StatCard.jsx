import React from 'react';

// KPI card: the left bar color marks the metric type
export default function StatCard({ label, value, subtext, color = 'blue' }) {
  return (
    <div className = { `kpi-card kpi-${ color }` }>
      <div className = "kpi-title">{ label }</div>
      <div className = "kpi-number">{ value }</div>
      { subtext && <div className = "kpi-footnote">{ subtext }</div> }
    </div>
  );
}
