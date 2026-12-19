# Phase 10 local beta readiness

[The roadmap](ROADMAP.md) calls Phase 10 external beta testing. This local review covers the freelancer workflow and three defects found before a cohort trial. No external feedback was collected. Physical-device behavior, cohort feedback and beta exit approval remain open.

## What the screens measure

The workspace provider exposes either the signed-in user's personal records or the local demo partition. Financial summaries select the profile currency. Changing that currency changes the selection and defaults for new documents. It leaves existing amounts and currencies intact. Save Invoicing settings once to publish an older device-only currency preference to the account. A fresh installation reads the provisioned profile's currency.

| Surface | Source and rule |
| --- | --- |
| Dashboard projects and clients | All projects with status Active, first two cards. Active clients count distinct nonempty client links on those projects. No reporting-period or currency filter. |
| Projects and Clients | Headers count the full respective collection. Project search matches project or client and can filter by status. Clients sort by name and search name, company or email. Each client shows its active project count and a payment flag for any Sent invoice in any currency. |
| Project cards and detail | ledger.progress rounds completed tasks divided by all tasks to a whole percentage. No tasks gives zero unless the project is Completed, which gives 100%. Budget uses the project currency. Schedule, milestones, tasks and linked invoices belong to that project. |
| Dashboard Upcoming and Deadlines | ledger.deadlines sorts dated projects and unfinished dated tasks by ascending due day, including overdue days. Completed projects and their tasks are excluded. Dashboard shows three, Deadlines shows all. Task detail uses the same due date and completion state. Invoice due dates are separate. |
| Dashboard activity and bell | The latest four workspace activity entries and a dot for activity newer than seenAt. Device activity is separate from financial history. |
| Dashboard revenue and Finances cash flow | RevenueChart uses ledger.series. Only Paid invoices count, by paidOn, in the selected currency. Both default to six calendar months through today. This month uses seven-day buckets starting on day one. Other choices are three months and year to date. The percentage compares the two previous closed months when both have income. Finances overlays spending by expense date. |
| Outstanding and overdue | All Sent invoices in the selected currency, including those past due, across all periods. ledger.invoiceStatus displays Overdue when due is before today. The insight opens just those overdue invoices in the selected currency. Choosing a list filter restores all currencies. |
| Expenses, net and largest category | Monthly expenses use the current calendar month through today on Finances and narrow Dashboard layouts. Net subtracts selected-period spending from selected-period paid income. Largest category ranks expense sums over that same period. Unknown inputs leave dependent figures unavailable. |
| Invoice and expense lists | All dates and currencies. Invoice status and number or client search, sorted by issue date then number descending. Expense category and description search, newest expense date first. Rows show original currencies and tolerate missing links. Review copies are outside the synchronized lists and totals. |
| Client and invoice detail | Client billed totals exclude drafts and group by currency. Unpaid is the Sent subset. Linked invoice lists include drafts. Invoice totals round each line to cents before discount and tax using ledger.totals. Dates distinguish issue, due and payment. Billing snapshots survive removed links. |

## Local evidence

The screen harness renders the real chart calculation, forms, cards and lists with native drawing and navigation controls substituted. The integration tests use disposable local Auth accounts. See [consistency tests](../tests/consistency.test.mjs) and [expense tests](../tests/expenses.test.mjs).

- A clean login previously fell back to USD after choosing ZAR. Saving the invoicing currency now updates only the signed-in profile's currency column and a clean session reads it.
- An expense fetch failure previously hid income and outstanding balances. The overview now shows independent values and withholds net until both sources load. The inverse applies when invoices fail.
- The overdue insight previously opened invoices from every currency. Its initial list now matches the count.
- Existing payment dates, cent rounding, task progress, deadline ordering, month boundaries, account isolation, review exclusion and project deletion behavior passed the local workflow.

For the cohort trial, record device, selected currency and period, reproduction steps and expected versus observed figures. Review any duplicated charge, lost history, cross-account display or incorrect total before beta exit.
