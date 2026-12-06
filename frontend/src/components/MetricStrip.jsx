import React from 'react';
import { Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';

// A single 56px strip of totals (replaces the KPI card grid).
// metrics: [ { key, label, value, unit?, info?, isKey? } ]; isKey tints the number that drives decisions
export default function MetricStrip( { metrics } ) {

  return (
    <div className = "metric-strip">
      { metrics.map( ( metric ) => (
        <div key = { metric.key } className = { `metric${ metric.isKey ? ' is-key' : '' }` }>
          <div className = "metric-label">
            { metric.label }
            { metric.info && (
              <Tooltip title = { metric.info }>
                <InfoCircleOutlined className = "metric-info" aria-label = { metric.info } />
              </Tooltip>
            ) }
          </div>
          <div className = "metric-value">
            { metric.value }
            { metric.unit && <small>{ metric.unit }</small> }
          </div>
        </div>
      ) ) }
    </div>
  );
}
