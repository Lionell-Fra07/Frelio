begin;
select plan(27);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'finance@example.test');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1', true);
set local role authenticated;

select ok(bool_and(private.is_iso4217_currency(code)), 'app currencies and current replacements are recognized')
from unnest(array['USD','ZAR','EUR','GBP','CAD','AUD','XCG','ZWG','XAD','SLE','JPY']) code;
select ok(not bool_or(private.is_iso4217_currency(code)), 'retired, test, missing and malformed codes are rejected')
from unnest(array['ANG','BGN','CUC','SLL','ZWL','XXX','XTS','ZZZ','usd','USD ','']) code;

update public.profiles set currency = 'XCG';
insert into public.projects (workspace_id, name, budget, currency)
select id, 'Budget', 9999999999999999.99, 'ZWG' from public.workspaces;
insert into public.expenses (workspace_id, name, amount, currency)
select id, 'Expense', 12.34, 'SLE' from public.workspaces;
insert into public.invoices (workspace_id, number, due_date, currency, discount_percentage, tax_percentage)
select id, 'NUM', current_date, 'XCG', 0, 100 from public.workspaces;
insert into public.invoice_items (invoice_id, name, quantity, rate)
select id, 'Precision', 0.001, 0 from public.invoices;

select is((select budget from public.projects), 9999999999999999.99::numeric, 'maximum budget remains exact');
select is((select amount from public.expenses), 12.34::numeric, 'expense cents remain exact');
select is((select quantity from public.invoice_items), 0.001::numeric, 'minimum positive quantity remains exact');
select throws_ok($$update public.profiles set currency = 'BGN'$$, '23514', null, 'profile rejects retired currency');
select throws_ok($$update public.projects set currency = 'ANG'$$, '23514', null, 'project rejects retired currency');
select throws_ok($$update public.invoices set currency = 'ZWL'$$, '23514', null, 'invoice rejects retired currency');
select throws_ok($$update public.expenses set currency = 'CUC'$$, '23514', null, 'expense rejects retired currency');

-- Constrained numeric columns reject infinities during coercion, before CHECK.
-- NaN reaches CHECK and must be rejected on all six financial fields.
select throws_ok(format('update public.%I set %I = %L', tbl, col, val),
                 case when val = 'NaN' then '23514' else '22003' end, null,
                 format('%s.%s rejects %s', tbl, col, val))
from (values ('projects','budget'), ('expenses','amount'), ('invoice_items','rate'),
             ('invoice_items','quantity'), ('invoices','discount_percentage'), ('invoices','tax_percentage')) f(tbl,col)
cross join (values ('NaN'), ('Infinity'), ('-Infinity')) n(val);

reset role;
select * from finish();
rollback;
