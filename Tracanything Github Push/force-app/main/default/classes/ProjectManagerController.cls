public with sharing class ProjectManagerController{
    public SalesHub__Project__c Project {get; set;}
    public SalesHub__PMO_Task__c Task {get;set;}
    
    public List<SalesHub__Project__c>  AllProjects {get; set;} 
    public List<SalesHub__PMO_Task__c> AllTasks    {get; set;}
    public List<SalesHub__PMO_Task__c> Tasks       {get; set;}
    public List<SalesHub__PMO_Task__c> CTasks      {get; set;}
    public List<SalesHub__PMO_Task__c> NTasks      {get; set;}
    public List<SalesHub__PMO_Comment__c> TComments{get; set;}
    public List<SalesHub__PMO_Comment__c> PComments{get; set;}
    public List<FeedItem> FeedItems   {get; set;}
    
    public Map<String,List<SalesHub__Project__c>> 
                AllProjectsByType        {get; set;}
    
    public String ProjectId;
    public String TaskId;
    public String ProjectRes ;
    public Integer conCount = 0;
    public Integer projectIDCount = 0;
    public Integer taskCount = 0;
    public void setProjectRes(String s){
        ProjectRes = s;
    }
    public String getProjectRes(){
        return ProjectRes;
    }
    public void setProjectId(String pid){
        if(ProjectId!=pid ){
            ProjectId = pid;
            GetTasksbyProjectId();
            //GetCTasksbyProjectId();
            //GetNTasksbyProjectId();
            //GetAllTasksbyProjectId();
            GetAllCommentsbyProjectId();
            GetProjectattachment(ProjectId);
            system.debug('T@ProjectId-'+ProjectId);
            if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__Project__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__Project__c', 'Name, SalesHub__Active__c, SalesHub__Description__c, SalesHub__Entered_Time_In_days__c, SalesHub__Estimated_Time_In_Days__c,SalesHub__Stage__c, SalesHub__Project_Type__c')){
                Project = [Select id, Name, SalesHub__Active__c, SalesHub__Description__c, SalesHub__Entered_Time_In_days__c, SalesHub__Estimated_Time_In_Days__c,
                           SalesHub__Stage__c, SalesHub__Project_Type__c from SalesHub__Project__c Where Id =:ProjectId];
            }
            
           system.debug('T-ProjectValues'+project); 
        }
    }
    public String getProjectId(){
        return ProjectId;
    }
    public SalesHub__Project__c getProject(){
        return Project;
    }
    public Map<String,List<SalesHub__Project__c>> getAllProjectsByType(){
        return AllProjectsByType;
    }
    public void setTaskId(String tid){
        if(TaskId!=tid){
            TaskId = tid;
            GetAllCommentsbyTasksId();
            GetTaskattachment(TaskId);
            FeedItems();
            
        }
    }
    
    public String getTaskId(){
        return TaskId;
    }
    
    public ProjectManagerController(){
        conCount  ++;
        System.debug('Set Con Count : '+conCount ); // Output: Value is: New
        
        Project = new SalesHub__Project__c();
        Task = new SalesHub__PMO_Task__c();
        Tasks = new List<SalesHub__PMO_Task__c>();
        AllProjectsByType = new Map<String,List<SalesHub__Project__c>>();
        AllTasks = new List<SalesHub__PMO_Task__c>();
        Tasks = new List<SalesHub__PMO_Task__c>();
        CTasks = new List<SalesHub__PMO_Task__c>();
        NTasks = new List<SalesHub__PMO_Task__c>();
        TComments = new List<SalesHub__PMO_Comment__c>();
        PComments = new List<SalesHub__PMO_Comment__c>();
        FeedItems = new List<FeedItem>();
        AllProjectsByType = new Map<String,List<SalesHub__Project__c>>();
        system.debug(ProjectId  + 'ProjectId ???');
        //ProjectResource = 'a006g000003LFxQAAW';
        // Project resources 
        
        //StatusTaskpicklist();
        //ProjectId = ApexPages.currentPage().getParameters().get('pid');
        if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__Project__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__Project__c', 'Name, SalesHub__Project_Type__c, SalesHub__Active__c, SalesHub__Entered_Time_In_days__c, SalesHub__Stage__c, SalesHub__Estimated_Time_In_Days__c')){
            AllProjects = [Select id, Name, SalesHub__Project_Type__c, SalesHub__Active__c, 
                           SalesHub__Entered_Time_In_days__c, SalesHub__Stage__c, SalesHub__Estimated_Time_In_Days__c from
                           SalesHub__Project__c limit 50000];
        }
        for(SalesHub__Project__c pro: AllProjects ) {
            if(AllProjectsByType.containsKey(pro.SalesHub__Project_Type__c) && AllProjectsByType.get(pro.SalesHub__Project_Type__c) != null) {
                List<SalesHub__Project__c> lst_pro = AllProjectsByType.get(pro.SalesHub__Project_Type__c);
                lst_pro.add(pro);
                AllProjectsByType.put(pro.SalesHub__Project_Type__c,lst_pro); 
            }   
            else {
                AllProjectsByType.put(pro.SalesHub__Project_Type__c, new List<SalesHub__Project__c> {pro});
                
            }
        }
        StatusValues = getStatusPickListValuesIntoList();
        PriorityValues = getPriorityPickListValuesIntoList();
        UserMap = getUserNames();
        
    }
    public List<FeedItem> FeedItems(){
        if(ObjectAndFieldAccessClass.isObjectAccessible('FeedItem') && ObjectAndFieldAccessClass.isFieldsAccessible('FeedItem', 'Body, CreatedDate, InsertedById')){
            FeedItems = [
                select Body, CreatedDate, InsertedById, InsertedBy.name
                from FeedItem 
                where ParentId =:TaskId order by CreatedDate desc limit 20000];
        }
        return FeedItems ; 
    }
    public List<SalesHub__PMO_Comment__c> GetAllCommentsbyTasksId(){
        if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Comment__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Comment__c', 'Name, OwnerId, Owner.Name, SalesHub__PMO_Task__c, SalesHub__Content__c,SalesHub__Created_at__c')){
            TComments = [Select Id, Name, OwnerId, Owner.Name, 
                         SalesHub__PMO_Task__c, SalesHub__Content__c,SalesHub__Created_at__c From 
                         SalesHub__PMO_Comment__c Where SalesHub__PMO_Task__c =:TaskId limit 50000];
        }
        return TComments;
    }
    public List<SalesHub__PMO_Comment__c> GetAllCommentsbyProjectId(){
        if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Comment__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Comment__c', 'Name, OwnerId, Owner.Name, SalesHub__PMO_Task__c, SalesHub__Content__c,SalesHub__Created_at__c')){
            PComments = [Select Id, Name, OwnerId, Owner.Name, SalesHub__PMO_Task__c, 
                         SalesHub__Content__c,SalesHub__Created_at__c From 
                         SalesHub__PMO_Comment__c Where SalesHub__Project__c =:ProjectId limit 50000];
        }
        return PComments;
    }
    public List<String> StatusValues   {get; set;}
    public List<String> PriorityValues {get; set;}
    public List<User>   UserMap        {get; set;}
    
    public  List<User> getUserNames(){
        List<User> Users = new List<User>();
        if(ObjectAndFieldAccessClass.isObjectAccessible('User') && ObjectAndFieldAccessClass.isFieldsAccessible('User', 'Name')){
            Users = [Select id, Name from User limit 5000];
        }
        return Users;
    }
    public List<String> getStatusPickListValuesIntoList(){
       List<String> pickListValuesList= new List<String>();
        Schema.DescribeFieldResult fieldResult = SalesHub__PMO_Task__c.SalesHub__Status__c.getDescribe();
        List<Schema.PicklistEntry> ple = fieldResult.getPicklistValues();
        for( Schema.PicklistEntry pickListVal : ple){
            pickListValuesList.add(pickListVal.getLabel());
        }     
        return pickListValuesList;
    }
    
    public List<String> getPriorityPickListValuesIntoList(){
       List<String> pickListValuesList= new List<String>();
        Schema.DescribeFieldResult fieldResult = SalesHub__PMO_Task__c.SalesHub__Priority__c.getDescribe();
        List<Schema.PicklistEntry> ple = fieldResult.getPicklistValues();
        for( Schema.PicklistEntry pickListVal : ple){
            pickListValuesList.add(pickListVal.getLabel());
        }     
        return pickListValuesList;
    }
    
    
    public String TaskJson {get;set;}
    public List<SalesHub__PMO_Task__c> GetAllTasksbyProjectId()
    {
        try{
            if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'SalesHub__Assigned_To__c,SalesHub__Comments__c,SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name')){
                
                AllTasks = [Select id,SalesHub__Assigned_To__c,
                            SalesHub__Comments__c,
                            SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,
                            SalesHub__Subject__c,Name, SalesHub__Assigned_To__r.Name,SalesHub__Project__r.Name
                            from SalesHub__PMO_Task__c
                            where SalesHub__Project__c=:ProjectId  order by SalesHub__Sort_Order__c  limit 50000];
            }
            List<Data> LstTasksInJson =  new List<Data>();
            List<Links> LstLinkInJson =  new List<Links>();  
            Data data = new Data();
            for(SalesHub__PMO_Task__c t: AllTasks){
                data.Id = t.Id;
                data.text = t.Name;
                data.test = t.Id;
                data.start_date = '01-04-2018';
                data.duration = 18;
                data.order = 10;
                data.progress = '0.9';
                data.edit = '';
                LstTasksInJson.add(data);
                LstLinkInJson.add(new Links(t.id,'', '',''));
                data = new Data();

            }
               // Map<List<Data>, List<Links>> LstJson = new Map<List<Data>, List<Links>>();
            //TaskJson = JSON.serialize(LstJson);
            TaskJson = JSON.serialize(LstTasksInJson);
            System.debug(JSON.serialize(LstTasksInJson) + ' ?json ???'); 
            system.debug(TaskJson+ ' TaskJson???');
            return AllTasks;
        }catch(Exception e){
            // "id": "177", "text": "Task #1", "test": "177", "start_date": "01-04-2018", "duration": 18, "order": 10, "progress": "0.9"
        }
        return null;
    }
     public class Links {
        public String id {get;set;} 
        public String source {get;set;} 
        public String target {get;set;} 
        public String type_Z {get;set;} // in json: type
        public Links(){}
        public Links(String Id, String src, String targ, String type){}
    }    
    public class Data {
        public String id {get;set;} 
        public String text {get;set;} 
        public String test {get;set;} 
        public String start_date {get;set;} 
        public Integer duration {get;set;} 
        public Integer order {get;set;} 
        public String progress {get;set;}
        public string edit {get;set;}
        public Data(){}
        
    }
    
    public void GetTasksbyProjectId()
    {
        List<SalesHub__PMO_Task__c> tempList = new List<SalesHub__PMO_Task__c>();
        Tasks = new List<SalesHub__PMO_Task__c>();
        CTasks = new List<SalesHub__PMO_Task__c>();
        NTasks = new List<SalesHub__PMO_Task__c>();
        try{
            if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'SalesHub__Assigned_To__c,SalesHub__Comments__c,SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name')){
                tempList = [Select id,SalesHub__Assigned_To__c,
                            SalesHub__Comments__c,
                            SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Priority_Color__c, 
                            SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name, 
                            SalesHub__Assigned_To__r.Name,SalesHub__Project__r.Name
                            from SalesHub__PMO_Task__c
                            where SalesHub__Project__c=:ProjectId order by SalesHub__Sort_Order__c limit 50000];
            }
            if(tempList.size() > 0){
                for(SalesHub__PMO_Task__c itm: tempList){
                   if(itm.SalesHub__status__c == 'In Progress'){
                       Tasks.add(itm);
                   }
                   if(itm.SalesHub__status__c == 'Completed'){
                       CTasks.add(itm);
                   }
                   if(itm.SalesHub__status__c == 'Not Started'){
                       NTasks.add(itm);
                   } 
                }
            }
            //return Tasks;
        }catch(Exception e){
        
        }
        //return null;
    }
    public List<SalesHub__PMO_Task__c> GetCTasksbyProjectId()
    {
        try{
            if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'SalesHub__Assigned_To__c,SalesHub__Comments__c,SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name')){
                CTasks = [Select id,
                          SalesHub__Assigned_To__c,
                          SalesHub__Comments__c,
                          SalesHub__Due_Date__c,Priority__c,
                          SalesHub__Priority_Color__c, 
                          SalesHub__Project__c,
                          SalesHub__Status__c,
                          SalesHub__Subject__c,Name, 
                          SalesHub__Assigned_To__r.Name,
                          SalesHub__Project__r.Name
                          from SalesHub__PMO_Task__c 
                          where SalesHub__Project__c=:ProjectId AND 
                          SalesHub__status__c = 'Completed'  order by SalesHub__Sort_Order__c  limit 50000];
            }
            return CTasks;
        }catch(Exception e){
        
        } 
        return null;
    }
    public List<SalesHub__PMO_Task__c> GetNTasksbyProjectId()
    {
        try{
            if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'SalesHub__Assigned_To__c,SalesHub__Comments__c,SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name')){
                
                NTasks = [Select id,
                          SalesHub__Assigned_To__c,
                          SalesHub__Comments__c,
                          SalesHub__Due_Date__c,Priority__c,
                          SalesHub__Priority_Color__c, 
                          SalesHub__Project__c,
                          SalesHub__Status__c,
                          SalesHub__Subject__c,Name, 
                          SalesHub__Assigned_To__r.Name,
                          SalesHub__Project__r.Name
                          from SalesHub__PMO_Task__c 
                          where SalesHub__Project__c=:ProjectId AND 
                          SalesHub__status__c = 'Not Started'  order by Sort_Order__c  limit 50000];
                
            }
           
            return NTasks;
        }catch(Exception e){
        
        }
        return null;
    }
    
    public List<ContentDocumentLink> TaskAttachments {get;set;}
    public List<ContentDocumentLink> GetTaskattachment(String taskId)
    {
        if(ObjectAndFieldAccessClass.isObjectAccessible('ContentDocumentLink') && ObjectAndFieldAccessClass.isFieldsAccessible('ContentDocumentLink', 'LinkedEntityId, ContentDocumentId, Visibility, IsDeleted, ShareType')){
            
            TaskAttachments = [SELECT Id, LinkedEntityId, ContentDocumentId, Visibility, IsDeleted, ShareType,
                               ContentDocument.Title, ContentDocument.createdDate, ContentDocument.FileType, ContentDocument.LatestPublishedVersionId FROM ContentDocumentLink WHERE LinkedEntityId =:taskid limit 100];
        }
        return TaskAttachments;
    }
    public List<ContentDocumentLink> ProjectAttachments {get;set;}
    public List<ContentDocumentLink> GetProjectattachment(String projectId)
    {
        if(ObjectAndFieldAccessClass.isObjectAccessible('ContentDocumentLink') && ObjectAndFieldAccessClass.isFieldsAccessible('ContentDocumentLink', 'LinkedEntityId, ContentDocumentId, Visibility, IsDeleted, ShareType')){
            ProjectAttachments = [SELECT Id, LinkedEntityId, ContentDocumentId, Visibility, IsDeleted, ShareType,
                                  ContentDocument.Title, ContentDocument.createdDate, ContentDocument.FileType, ContentDocument.LatestPublishedVersionId FROM ContentDocumentLink WHERE LinkedEntityId =:projectId limit 100];
        }
        return ProjectAttachments;
    }
    
    public Attachment attachment {
      get {
          if (attachment == null)
            attachment = new Attachment();
            attachment.isprivate = true;
          return attachment;
        }
      set;
      }
    
    @RemoteAction
public static String CreateTask(String Tname, String Status, String Priority, String subject, String DueDate, String Comments, String AssignTo, String ProjectId){
    String result = '';
    try {
        // Check if object and fields are accessible
        if (ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && 
            ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'Name,SalesHub__Assigned_To__c, SalesHub__Comments__c, SalesHub__Due_Date__c, SalesHub__Priority__c, SalesHub__Status__c,SalesHub__Subject__c')) {
                
            // Check if the object is creatable
            if (Schema.sObjectType.SalesHub__PMO_Task__c.isCreateable()) {
                SalesHub__PMO_Task__c Task = new SalesHub__PMO_Task__c();
                Task.SalesHub__Assigned_To__c = AssignTo;
                Task.SalesHub__Comments__c = Comments;
                Task.SalesHub__Due_Date__c = Date.ValueOf(DueDate);
                Task.SalesHub__Priority__c = Priority;
                Task.SalesHub__Status__c = status;
                Task.SalesHub__Subject__c = subject;
                Task.Name = Tname;
                
                insert Task;
                result = 'Task has been created successfully.';
            } else {
                result = 'You do not have permission to create this task.';
            }
        }
    } catch (Exception e) {
        result = e.getMessage();
    }
    
    return result;
}

  
    
   @RemoteAction
public static String UpdateTask(String TaskId, String Tname, String Status, String Priority, String subject, String DueDate, String Comments, String AssignTo) {
    String result = '';
    try {
        // Check if object and fields are accessible
        if (ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && 
            ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'SalesHub__Assigned_To__c,SalesHub__Priority_Color__c, SalesHub__Comments__c,SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name') && 
            Schema.sObjectType.SalesHub__PMO_Task__c.isUpdateable()) {
                
            // Retrieve the task record
            SalesHub__PMO_Task__c Task = [SELECT Id,
                                               SalesHub__Assigned_To__c,
                                               SalesHub__Priority_Color__c, 
                                               SalesHub__Comments__c,
                                               SalesHub__Due_Date__c,
                                               SalesHub__Priority__c,
                                               SalesHub__Project__c,
                                               SalesHub__Status__c,
                                               SalesHub__Subject__c, Name, 
                                               SalesHub__Assigned_To__r.Name,
                                               SalesHub__Project__r.Name
                                               FROM SalesHub__PMO_Task__c
                                               WHERE Id = :TaskId LIMIT 1];

            // Update task fields
            Task.SalesHub__Assigned_To__c = AssignTo;
            Task.SalesHub__Comments__c = Comments;
            Task.SalesHub__Due_Date__c = Date.valueOf(DueDate);
            Task.SalesHub__Priority__c = Priority;
            Task.SalesHub__Status__c = Status;
            Task.SalesHub__Subject__c = subject;
            Task.Name = Tname;

            // Perform update
            update Task;
            result = 'Task has been updated successfully.';
        } else {
            result = 'You do not have permission to update the task.';
        }
        
    } catch (Exception e) {
        result = e.getMessage();
    }    
    return result;
}

    @RemoteAction
public static String DeleteTask(String TaskId) {
    String result = '';
    try {
        // Check if object and fields are accessible
        Boolean isObjectAccessible = ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c');
        Boolean isFieldsAccessible = ObjectAndFieldAccessClass.isFieldsAccessible(
            'SalesHub__PMO_Task__c', 
            'SalesHub__Assigned_To__c,SalesHub__Priority_Color__c,SalesHub__Comments__c,SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name'
        );
        Boolean isDeletable = Schema.sObjectType.SalesHub__PMO_Task__c.isDeletable();

        if (isObjectAccessible && isFieldsAccessible && isDeletable) {
            // Retrieve the task record
            SalesHub__PMO_Task__c Task = [
                SELECT Id,
                       SalesHub__Priority_Color__c,
                       SalesHub__Assigned_To__c,
                       SalesHub__Comments__c,
                       SalesHub__Due_Date__c,
                       SalesHub__Priority__c,
                       SalesHub__Project__c,
                       SalesHub__Status__c,
                       SalesHub__Subject__c, 
                       Name, 
                       SalesHub__Assigned_To__r.Name,
                       SalesHub__Project__r.Name
                FROM SalesHub__PMO_Task__c
                WHERE Id = :TaskId 
                LIMIT 1
            ];

            // Clearly protected delete
            delete Task;

            result = 'Task has been deleted successfully.';
        } else {
            result = 'You do not have permission to delete this task.';
        }

    } catch (Exception e) {
        result = e.getMessage();
    }
    return result;
}

    

    
    @RemoteAction
    public static SalesHub__PMO_Task__c GetTaskById(String TaskId){
        try{
            if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'SalesHub__Assigned_To__c,SalesHub__Priority_Color__c, SalesHub__Comments__c,SalesHub__Due_Date__c,SalesHub__Priority__c,SalesHub__Project__c,SalesHub__Status__c,SalesHub__Subject__c,Name')){
                SalesHub__PMO_Task__c  Task = [Select id,
                                               SalesHub__Priority_Color__c,
                                               SalesHub__Assigned_To__c,
                                               SalesHub__Comments__c,
                                               SalesHub__Due_Date__c,
                                               SalesHub__Priority__c,
                                               SalesHub__Project__c,
                                               SalesHub__Status__c,
                                               SalesHub__Subject__c,Name, 
                                               SalesHub__Assigned_To__r.Name,
                                               SalesHub__Project__r.Name, (SELECT Id, Name FROM Attachments) 
                                               from SalesHub__PMO_Task__c
                                               where Id=:TaskId limit 1];
                return Task;
            }
        }catch(Exception e){} 
        return null;   
    }
    
    @RemoteAction
    public static ContentVersion uploadFile(blob file, String fName, String fType, String fDescription, ID tid) {
        
            ContentVersion ContVerFile = new ContentVersion();
            if(Schema.sObjectType.ContentVersion.fields.VersionData.isCreateable()){
                ContVerFile.VersionData = file;
            }
            if(Schema.sObjectType.ContentVersion.fields.Title.isCreateable()){
                ContVerFile.Title = fName; 
            }
            if(Schema.sObjectType.ContentVersion.fields.ContentLocation.isCreateable()){
                ContVerFile.ContentLocation= 'S';
            }
            if(Schema.sObjectType.ContentVersion.fields.pathOnClient.isCreateable()){
                ContVerFile.pathOnClient = fName;
            }
           if (Schema.sObjectType.ContentVersion.isCreateable()) {
    insert ContVerFile;

    if (ObjectAndFieldAccessClass.isObjectAccessible('ContentVersion') &&
        ObjectAndFieldAccessClass.isFieldsAccessible('ContentVersion', 'ContentDocumentId')) {

        // Retrieve the ContentDocumentId after insert
        Id conDoc = [SELECT ContentDocumentId FROM ContentVersion WHERE Id = :ContVerFile.Id].ContentDocumentId;

        // Check if the ContentDocumentLink object is creatable before performing insert
        if (Schema.sObjectType.ContentDocumentLink.isCreateable()) {
            ContentDocumentLink cDe = new ContentDocumentLink();
            cDe.ContentDocumentId = conDoc;
            cDe.LinkedEntityId = tid;
            cDe.ShareType = 'I';
            cDe.Visibility = 'AllUsers';

            // Insert ContentDocumentLink
            insert cDe;
        }
     }
}

        return null;
    }
    
    public List<SelectOption> getdynamiclist() {
        List<SelectOption> options = new List<SelectOption>();
        options.add(new SelectOption('', 'None'));
           Schema.DescribeFieldResult fieldResult = SalesHub__Project__c.SalesHub__Stage__c.getDescribe();
           List<Schema.PicklistEntry> ple = fieldResult.getPicklistValues();
                
           for( Schema.PicklistEntry f : ple)
           {
              options.add(new SelectOption(f.getLabel(), f.getValue()));
           }   
        return options;
    }
    
    public List<SelectOption> getProjectTypelist() {
        List<SelectOption> options = new List<SelectOption>();
        options.add(new SelectOption('', 'None'));
        
           Schema.DescribeFieldResult fieldResult = SalesHub__Project__c.SalesHub__Project_Type__c.getDescribe();
           List<Schema.PicklistEntry> ple = fieldResult.getPicklistValues();
                
           for( Schema.PicklistEntry f : ple)
           {
              options.add(new SelectOption(f.getLabel(), f.getValue()));
           }   
        return options;
    }
    @RemoteAction
    public static void mentionedUser(Id parentid, id userid, string PostBody){           
        if(ObjectAndFieldAccessClass.isObjectAccessible('SalesHub__PMO_Task__c') && ObjectAndFieldAccessClass.isFieldsAccessible('SalesHub__PMO_Task__c', 'Id,SalesHub__Project__c,Name')){
            SalesHub__PMO_Task__c c = [ Select SalesHub__Project__r.OwnerId, id From 
                                       SalesHub__PMO_Task__c  Where Id =:parentid];
            
            ConnectApi.FeedItemInput feedItemInput = new ConnectApi.FeedItemInput();
            ConnectApi.MentionSegmentInput mentionSegmentInput = new ConnectApi.MentionSegmentInput();
            ConnectApi.MessageBodyInput messageBodyInput = new ConnectApi.MessageBodyInput();
            ConnectApi.TextSegmentInput textSegmentInput = new ConnectApi.TextSegmentInput();
            
            messageBodyInput.messageSegments = new List<ConnectApi.MessageSegmentInput>();
            
            mentionSegmentInput.id = userid;
            messageBodyInput.messageSegments.add(mentionSegmentInput);
            
            textSegmentInput.text = ' ' + PostBody;
            messageBodyInput.messageSegments.add(textSegmentInput);
            
            feedItemInput.body = messageBodyInput;
            feedItemInput.feedElementType = ConnectApi.FeedElementType.FeedItem;
            feedItemInput.subjectId = c.Id;
            
            ConnectApi.ChatterFeeds.postFeedElement(Network.getNetworkId(), feedItemInput);
        }
   }
}