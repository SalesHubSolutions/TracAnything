public with sharing class ControlPadController {
    
    @AuraEnabled
    public static void saveDigestSettings(Map<String, Object> settings) {
        // Your save logic here
    }
    
    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getDigestSettings() {
        // Your fetch logic here
        return new Map<String, Object>();
    }
}