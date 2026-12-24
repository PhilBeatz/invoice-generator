import React from 'react';
import './invoice-editor.css';

export default function InvoiceBasics({ invoice, updateField, updateItem, addItem, removeItem, changeMode, chooseCustomer, chooseProducts }) {
  const hourly = invoice.invoiceMode === 'hours';
  const units = hourly ? 'hours' : 'quantity';
  const price = hourly ? 'rate' : 'price';

  return <section className="invoice-basics" aria-label="Invoice essentials">
    <div className="invoice-parties">
      <label>From<input value={invoice.businessName} placeholder="Your business name"
        onChange={e => updateField('businessName', e.target.value)} /></label>
      <label>Bill to<input value={invoice.customerName} placeholder="Customer or company name"
        onChange={e => updateField('customerName', e.target.value)} /></label>
    </div>
    <button type="button" className="invoice-text-action" onClick={chooseCustomer}>Choose a saved customer</button>
    <div className="line-heading"><h2>Line items</h2>
      <select aria-label="Billing mode" value={invoice.invoiceMode} onChange={e => changeMode(e.target.value)}>
        <option value="products">By quantity</option><option value="hours">By the hour</option>
      </select>
    </div>
    {invoice.items.map((item, i) => <fieldset key={item.id} className="invoice-line">
      <legend>Line {i + 1}</legend>
      <label className="invoice-description">{hourly ? 'Service' : 'Description'}
        <input value={item.description || ''} placeholder={hourly ? 'e.g. Design consultation' : 'Product or service'}
          onChange={e => updateItem(item.id, 'description', e.target.value)} /></label>
      <div className="invoice-line-numbers">
        <label>{hourly ? 'Hours' : 'Quantity'}<input type="number" min="0" step="any" value={item[units] ?? ''}
          onChange={e => updateItem(item.id, units, e.target.value === '' ? '' : Number(e.target.value))} /></label>
        <label>{hourly ? 'Hourly rate' : 'Unit price'} ({invoice.currency})<input type="number" min="0" step="any"
          placeholder="0.00" value={item[price] || ''} onChange={e => updateItem(item.id, price, e.target.value === '' ? '' : Number(e.target.value))} /></label>
      </div>
      {!hourly && <details><summary>SKU / model{item.sku ? ' · ' + item.sku : ''}</summary>
        <label>SKU / model<input value={item.sku || ''} onChange={e => updateItem(item.id, 'sku', e.target.value)} /></label>
      </details>}
      {invoice.items.length > 1 && <button className="invoice-text-action" onClick={() => removeItem(item.id)}>Remove line {i + 1}</button>}
    </fieldset>)}
    <div className="line-actions"><button onClick={addItem}>+ Add line</button>
      <button className="invoice-text-action" onClick={chooseProducts}>Choose from saved products</button></div>
  </section>;
}
