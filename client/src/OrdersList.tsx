import React from 'react';
import type { Order } from './App';

interface Props {
  orders: Order[];
  selectedStatus: 'all' | 'received' | 'in_cleaning' | 'ready' | 'delivered';
}

const statusLabel: Record<string, string> = {
  received: 'Received',
  in_cleaning: 'In Cleaning',
  ready: 'Ready for Pickup',
  delivered: 'Delivered',
};

export const OrdersList: React.FC<Props> = ({ orders, selectedStatus }) => {
  if (orders.length === 0) {
    return <p>No active orders.</p>;
  }

  // Filter garments for each order based on selectedStatus
  const ordersWithFilteredGarments = orders
    .map((order) => ({
      ...order,
      garments: order.garments.filter(
        (g) => selectedStatus === 'all' || g.status === selectedStatus
      ),
    }))
    .filter((order) => order.garments.length > 0);

  if (ordersWithFilteredGarments.length === 0) {
    return (
      <p style={{
        color: '#666',
        fontStyle: 'italic',
        padding: '1rem',
        border: '1px dashed #ccc',
        borderRadius: 4,
        backgroundColor: '#fafafa',
        textAlign: 'center'
      }}>
        No garments found with the status "{statusLabel[selectedStatus] ?? selectedStatus}".
      </p>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {ordersWithFilteredGarments.map((order) => (
        <div
          key={order.id}
          style={{
            border: '1px solid #ccc',
            borderRadius: 4,
            padding: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <strong>{order.id}</strong>
            <span>{order.customerName}</span>
          </div>
          <small>Created: {new Date(order.createdAt).toLocaleString()}</small>
          <ul>
            {order.garments.map((g) => (
              <li key={g.id}>
                {g.description} - <em>{statusLabel[g.status] ?? g.status}</em>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};
