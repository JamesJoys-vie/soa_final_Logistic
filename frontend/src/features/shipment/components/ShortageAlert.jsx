import { Alert, Table } from 'antd';

/** 409 STOCK_INSUFFICIENT from Inventory: the short lines and the boxes still available. */
export default function ShortageAlert({ shortages, nameOf }) {
  return (
    <Alert
      type="error"
      showIcon
      message="Not enough available stock, the whole assignment was rejected"
      description={
        <Table
          size="small"
          rowKey="item_id"
          pagination={false}
          dataSource={shortages}
          columns={[
            { title: 'Item', dataIndex: 'item_id', render: nameOf },
            { title: 'Requested', dataIndex: 'requested', align: 'right' },
            { title: 'Available', dataIndex: 'available', align: 'right' },
            { title: 'Missing', dataIndex: 'missing', align: 'right' },
          ]}
        />
      }
    />
  );
}
