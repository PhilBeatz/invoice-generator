import React from 'react';
import './invoice-editor.css';

function InvoiceField({ id, label, error, ...inputProps }) {
  return <div className="invoice-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} {...inputProps} aria-invalid={error ? true : undefined}
      aria-describedby={error ? id + '-error' : undefined} />
    {error && <span className="invoice-field-error" id={id + '-error'}>{error}</span>}
  </div>;
}

export default function InvoiceBasics({ invoice, errors, updateField, updateItem, addItem, removeItem, changeMode, chooseCustomer, chooseProducts }) {
  const hourly = invoice.invoiceMode === 'hours';
  const units = hourly ? 'hours' : 'quantity';
  const price = hourly ? 'rate' : 'price';

  return <section className="invoice-basics" aria-label="Invoice essentials">
    <div className="invoice-parties">
      <InvoiceField id="invoice-from" label="From" error={errors["invoice-from"]} value={invoice.businessName} placeholder="Your business name"
        onChange={e => updateField('businessName', e.target.value)} />
      <InvoiceField id="invoice-bill-to" label="Bill to" error={errors["invoice-bill-to"]} value={invoice.customerName} placeholder="Customer or company name"
        onChange={e => updateField('customerName', e.target.value)} />
    </div>
    <button type="button" className="invoice-text-action" onClick={chooseCustomer}>Choose a saved customer</button>
    <div className="line-heading"><h2>Line items</h2>
      <select aria-label="Billing mode" value={invoice.invoiceMode} onChange={e => changeMode(e.target.value)}>
        <option value="products">By quantity</option><option value="hours">By the hour</option>
      </select>
    </div>
    {invoice.items.map((item, i) => <fieldset key={item.id} className="invoice-line">
      <legend>Line {i + 1}</legend>
      <InvoiceField id={'line-' + i + '-description'} label={hourly ? 'Service' : 'Description'}
        error={errors['line-' + i + '-description']} value={item.description || ''}
        placeholder={hourly ? 'e.g. Design consultation' : 'Product or service'}
        onChange={e => updateItem(item.id, 'description', e.target.value)} />
      <div className="invoice-line-numbers">
        <InvoiceField id={'line-' + i + '-units'} label={hourly ? 'Hours' : 'Quantity'}
          error={errors['line-' + i + '-units']} type="number" min="0" step="any" value={item[units] ?? ''}
          onChange={e => updateItem(item.id, units, e.target.value === '' ? '' : Number(e.target.value))} />
        <InvoiceField id={'line-' + i + '-price'} label={(hourly ? 'Hourly rate' : 'Unit price') + ' (' + invoice.currency + ')'}
          error={errors['line-' + i + '-price']} type="number" min="0" step="any" value={item[price] ?? ''} placeholder="0.00"
          onChange={e => updateItem(item.id, price, e.target.value === '' ? '' : Number(e.target.value))} />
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
