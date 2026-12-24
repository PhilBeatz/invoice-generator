import React from 'react';
import { Link } from 'react-router-dom';
import './home-hero.css';

export default function HomeHero({ darkMode }) {
  return <section className={'home-hero' + (darkMode ? ' dark' : '')}>
    <div className="hero-layout">
      <div className="hero-copy">
        <h1>Create your next invoice.</h1>
        <p>Add your client, enter your work and save a professional PDF. No account needed.</p>
        <Link className="hero-primary" to="/invoicegenerator">Create a free invoice <span aria-hidden="true">→</span></Link>
        <Link className="hero-secondary" to="/pricing">Explore plans for your business</Link>
      </div>
      <figure className="hero-paper" aria-label="Sample invoice">
        <div className="paper-top"><strong>Fern Studio</strong><span>INVOICE</span></div>
        <div className="paper-meta"><div><small>Bill to</small>Maple Market</div><div><small>Invoice number</small>INV-024</div></div>
        <table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody>
          <tr><td>Brand consultation</td><td>$250.00</td></tr><tr><td>Menu design</td><td>$480.00</td></tr>
        </tbody></table>
        <div className="paper-total"><span>Total due</span><strong>$730.00</strong></div>
      </figure>
    </div>
  </section>;
}
