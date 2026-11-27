import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { crmTemplates } from '@shared/crm';
import ConnectionMappingEditor from './ConnectionMappingEditor';
afterEach(cleanup);
const blueprint = crmTemplates.find(t => t.id === 'support')!.blueprint;
it('edits one mapping while preserving other objects and fields', () => {
  const change = vi.fn();
  render(<ConnectionMappingEditor blueprint={blueprint} value={JSON.stringify({ customers: { remoteObject:'Contact', fields:{name:'Name'} }, tickets:{remoteObject:'Case',fields:{subject:'Subject'}} })} disabled={false} onChange={change} />);
  fireEvent.change(screen.getByLabelText('Customers: Email remote field'), { target:{value:'Email'} });
  const result = JSON.parse(change.mock.calls[0][0]);
  expect(result.customers.fields).toEqual({name:'Name',email:'Email'});
  expect(result.tickets).toEqual({remoteObject:'Case',fields:{subject:'Subject'}});
});
it('rejects malformed advanced JSON without silently replacing it', () => {
  const change=vi.fn();
  render(<ConnectionMappingEditor blueprint={blueprint} value='{"broken"' disabled={false} onChange={change} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Correct it below');
  expect(change).not.toHaveBeenCalled();
});
it('locks guided controls for read-only users', () => {
  render(<ConnectionMappingEditor blueprint={blueprint} value='{}' disabled onChange={vi.fn()} />);
  expect(screen.getByLabelText('Customers: Email remote field')).toBeDisabled();
});
