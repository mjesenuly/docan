import {readFileSync} from 'node:fs';
const p = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const fields = ['fixedCloudMonthly','variableCloudPerUser','minutesPerUser','mediaPerMinute','speechPerMinute','tokensPerUser','modelPerMillionTokens','otherApiPerUser','monthlyRevenuePerUser','acquisitionCostPerCustomer','usersPerCustomer'];
for (const name of fields) {
  if (!Number.isFinite(p[name]) || p[name] < 0) throw new Error('Expected a nonnegative number for ' + name);
}
if (p.usersPerCustomer < 1) throw new Error('usersPerCustomer must be at least 1');
const perUser = p.variableCloudPerUser + p.minutesPerUser*(p.mediaPerMinute+p.speechPerMinute) + p.tokensPerUser*p.modelPerMillionTokens/1e6 + p.otherApiPerUser;
for (const users of [1000,10000,100000]) {
  const cost = p.fixedCloudMonthly/users + perUser;
  const grossProfit = p.monthlyRevenuePerUser-cost;
  console.log(JSON.stringify({users, monthlyCost:p.fixedCloudMonthly+users*perUser, costPerActiveUser:cost, grossMargin:p.monthlyRevenuePerUser ? grossProfit/p.monthlyRevenuePerUser : null, cacPaybackMonths:grossProfit>0?p.acquisitionCostPerCustomer/(grossProfit*p.usersPerCustomer):null}));
}