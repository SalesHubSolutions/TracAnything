public with sharing class BudgetForecastService {

    // =====================================================
    // ENTRY POINT
    // =====================================================
    public static void runRolling18MonthForecast(Id budgetVersionId) {

        Date startMonth = Date.today().toStartOfMonth();
        Date endMonth   = startMonth.addMonths(17);

        // 1️⃣ Load existing budget lines
        List<SalesHub__Budget_Line_Item__c> existingLines = [
            SELECT Id,
                   SalesHub__Cost_Center__c,
                   SalesHub__GL_Account__c,
                   SalesHub__Period_Start_Date__c,
                   SalesHub__Period_End_Date__c,
                   SalesHub__Amount__c,
                   SalesHub__Calculated_Amount__c,
                   SalesHub__Driver__c
            FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__c = :budgetVersionId
        ];

        if (existingLines.isEmpty()) {
            return; // Nothing to forecast
        }

        // 2️⃣ Ensure future months exist (structure only)
        ensureFutureMonths(
            budgetVersionId,
            existingLines,
            startMonth,
            endMonth
        );

        // 3️⃣ Apply drivers PER BUDGET LINE
        applyDriversPerLine(
            budgetVersionId,
            startMonth,
            endMonth
        );
    }

    // =====================================================
    // CREATE MISSING FUTURE MONTHS (NO DRIVER, NO CALC)
    // =====================================================
    private static void ensureFutureMonths(
        Id budgetVersionId,
        List<SalesHub__Budget_Line_Item__c> existingLines,
        Date startMonth,
        Date endMonth
    ) {

        Set<String> existingKeys = new Set<String>();
        Set<String> ccGlPairs = new Set<String>();

        for (SalesHub__Budget_Line_Item__c line : existingLines) {
            existingKeys.add(
                line.SalesHub__Cost_Center__c + '-' +
                line.SalesHub__GL_Account__c + '-' +
                String.valueOf(line.SalesHub__Period_Start_Date__c)
            );

            ccGlPairs.add(
                line.SalesHub__Cost_Center__c + '-' +
                line.SalesHub__GL_Account__c
            );
        }

        List<SalesHub__Budget_Line_Item__c> toInsert = new List<SalesHub__Budget_Line_Item__c>();

        for (String pair : ccGlPairs) {
            List<String> parts = pair.split('-');
            Id costCenterId = parts[0];
            Id glAccountId  = parts[1];

            Date cursor = startMonth;
            while (cursor <= endMonth) {

                String key = costCenterId + '-' + glAccountId + '-' + cursor;

                if (!existingKeys.contains(key)) {
                    toInsert.add(new SalesHub__Budget_Line_Item__c(
                        SalesHub__Budget_Version__c     = budgetVersionId,
                        SalesHub__Cost_Center__c        = costCenterId,
                        SalesHub__GL_Account__c         = glAccountId,
                        SalesHub__Period_Start_Date__c  = cursor,
                        SalesHub__Period_End_Date__c    = cursor.addMonths(1).addDays(-1),
                        SalesHub__Amount__c             = 0,
                        SalesHub__Is_Calculated__c      = false
                    ));
                }
                cursor = cursor.addMonths(1);
            }
        }

        if (!toInsert.isEmpty()) {
            insert toInsert;
        }
    }

    // =====================================================
    // APPLY DRIVER PER BUDGET LINE ITEM
    // =====================================================
    private static void applyDriversPerLine(
    Id budgetVersionId,
    Date startMonth,
    Date endMonth
) {

    List<SalesHub__Budget_Line_Item__c> lines = [
        SELECT Id,
               SalesHub__Cost_Center__c,
               SalesHub__GL_Account__c,
               SalesHub__Period_Start_Date__c,
               SalesHub__Amount__c,
               SalesHub__Calculated_Amount__c,
               SalesHub__Driver__c,
               SalesHub__Driver__r.SalesHub__Value__c
        FROM SalesHub__Budget_Line_Item__c
        WHERE SalesHub__Budget_Version__c = :budgetVersionId
          AND SalesHub__Period_Start_Date__c >= :startMonth
          AND SalesHub__Period_Start_Date__c <= :endMonth
        ORDER BY SalesHub__Cost_Center__c,
                 SalesHub__GL_Account__c,
                 SalesHub__Period_Start_Date__c
    ];

    Map<String, SalesHub__Driver__c> driverByKey = new Map<String, SalesHub__Driver__c>();
    Map<String, Decimal> lastMonthValue = new Map<String, Decimal>();

    List<SalesHub__Budget_Line_Item__c> updates = new List<SalesHub__Budget_Line_Item__c>();

    for (SalesHub__Budget_Line_Item__c line : lines) {

        String key = line.SalesHub__Cost_Center__c + '-' +
                     line.SalesHub__GL_Account__c;

        // 1️⃣ Capture driver from base line
        if (!driverByKey.containsKey(key) && line.SalesHub__Driver__c != null) {
            driverByKey.put(key, line.SalesHub__Driver__r);
        }

        // 2️⃣ If future month, inherit driver
        if (line.SalesHub__Driver__c == null && driverByKey.containsKey(key)) {
            line.SalesHub__Driver__c = driverByKey.get(key).Id;
        }

        // 3️⃣ If still no driver → skip
        if (!driverByKey.containsKey(key)) {
            continue;
        }

        Decimal growthRate = driverByKey.get(key).SalesHub__Value__c / 100;

        Decimal baseValue = lastMonthValue.containsKey(key)
            ? lastMonthValue.get(key)
            : (line.SalesHub__Amount__c != null ? line.SalesHub__Amount__c : 0);

        Decimal forecastValue = baseValue * (1 + growthRate);

        line.SalesHub__Calculated_Amount__c = forecastValue;
        line.SalesHub__Is_Calculated__c     = true;

        lastMonthValue.put(key, forecastValue);
        updates.add(line);
    }

    if (!updates.isEmpty()) {
        update updates;
    }
}

}