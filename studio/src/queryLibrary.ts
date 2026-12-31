// Supported DBX C SQL dialect. Templates are executable as written after their
// named prerequisites are created. Mutations use the isolated VivaPractice table.
import type { Table } from './types';
export type Example = { id:string; group:string; title:string; sql:string; explain:string; requires:string[]; strategy?:string; write?:boolean; creates?:string };
const q=(id:string,group:string,title:string,sql:string,explain:string,requires:string[]=['Students'],strategy='auto',write=false,creates?:string):Example=>({id,group,title,sql,explain,requires,strategy,write,creates});
export const practiceSchema='CREATE TABLE VivaPractice (ID INT PRIMARY KEY, Name TEXT NOT NULL, Marks REAL, Note TEXT);';
export const practiceRows="INSERT INTO VivaPractice VALUES (1, 'Asha', 78, NULL), (2, 'Ravi', 92, 'Present'), (3, 'Anu', 85, NULL);";
export const sourceSamples={
 TrainRequests:{schema:'CREATE TABLE TrainRequests (ID INT PRIMARY KEY, BoardAt INT, LeaveAt INT, PartySize INT);',insert:'INSERT INTO TrainRequests VALUES (1,1,4,3),(2,2,6,2),(3,4,8,3),(4,1,3,4),(5,6,8,2),(6,3,5,2);'},
 ExamRooms:{schema:'CREATE TABLE ExamRooms (ID INT PRIMARY KEY, Capacity INT, StepFree INT, Demand INT, NeedsAccess INT, Closed INT);',insert:'INSERT INTO ExamRooms VALUES (1,60,6,55,4,0),(2,60,6,60,6,1),(3,80,8,65,6,0),(4,100,10,70,7,0),(5,60,6,50,3,0),(6,60,6,60,3,0),(7,60,6,60,4,0),(8,60,6,60,4,0);'}
};
export const examples:Example[]=[
 q('all','Basics','Display all students','SELECT * FROM Students;','Reads all columns from the visible Students snapshot. A full scan is appropriate without a filter.'),
 q('projection','Basics','Select specific columns','SELECT ID, Name, Marks FROM Students;','Projection returns only the chosen columns.'),
 q('exact','Basics','Find student by primary key','SELECT * FROM Students WHERE ID = 103;','Exact equality can use Bloom-filter rejection and a chained hash lookup. Open Execution details for the actual path.'),
 q('where','Basics','Filter by department',"SELECT ID, Name FROM Students WHERE Department = 'Computer Science';",'Text equality uses a cost-based access-path choice.'),
 q('greater','Basics','Marks above 85','SELECT Name, Marks FROM Students WHERE Marks > 85 ORDER BY Marks DESC;','Numeric comparison followed by descending sort.'),
 q('and','Basics','Combine two conditions',"SELECT ID, Name, Marks FROM Students WHERE Department = 'Physics' AND Marks >= 80;",'Both conditions must be true; the chosen access path generates candidates and the remaining predicates verify them.'),
 q('between','Basics','Inclusive range','SELECT ID, Name, Marks FROM Students WHERE ID BETWEEN 103 AND 106 ORDER BY ID;','BETWEEN includes both endpoints. A B+ tree or skip list can supply ordered candidates.'),
 q('not','Basics','Not equal',"SELECT ID, Name FROM Students WHERE Department <> 'Physics';",'Returns students outside the named department.'),
 q('null','Basics','Check missing values','SELECT * FROM Students WHERE Email IS NULL;','NULL means missing, not zero or an empty string. The original sample has no missing emails.'),
 q('notnull','Basics','Check non-null values','SELECT ID, Email FROM Students WHERE Email IS NOT NULL;','Returns records with a known email.'),
 q('count','Basics','Count all records','SELECT COUNT(*) FROM Students;','Counts visible records; the original sample has 24.'),
 q('count-filter','Basics','Count filtered records','SELECT COUNT(*) FROM Students WHERE Marks >= 80;','Applies the filter before counting.'),
 q('sort','Basics','Sort marks ascending','SELECT ID, Name, Marks FROM Students ORDER BY Marks ASC;','C uses stable merge sort for SQL ORDER BY.'),
 q('top','Basics','Top five marks','SELECT ID, Name, Marks FROM Students ORDER BY Marks DESC LIMIT 5;','SORT then LIMIT returns the highest five. The separate Data Structures inspector demonstrates the top-K binary heap.'),
 q('page','Basics','Pagination','SELECT ID, Name FROM Students ORDER BY ID LIMIT 5 OFFSET 5;','Skip the first five sorted rows and return the next five.'),
 q('hash','Indexes & plans','Explain exact hash lookup','EXPLAIN ANALYZE SELECT * FROM Students WHERE ID = 103;','Executes the statement and exposes the measured plan. The auto strategy can use Bloom + hash.'),
 q('missing','Indexes & plans','Lookup absent key','EXPLAIN ANALYZE SELECT * FROM Students WHERE ID = 999999;','The sample has no such ID; observe the actual access path and examined rows. A Bloom filter can reject absent keys before hashing.'),
 q('bplus','Indexes & plans','Explain B+ tree range','EXPLAIN ANALYZE SELECT * FROM Students WHERE ID BETWEEN 103 AND 106;','Auto strategy estimates the cost of a numeric range and can choose B+ tree. Linked leaves support ordered range traversal.'),
 q('skip','Indexes & plans','Explain skip list range','EXPLAIN ANALYZE SELECT * FROM Students WHERE ID BETWEEN 103 AND 106;','Same range with Prefer Skip List selected. Compare the actual plan to the B+ tree run.',['Students'],'skip'),
 q('linear','Indexes & plans','Force linear scan','EXPLAIN ANALYZE SELECT * FROM Students WHERE ID BETWEEN 103 AND 106;','Same predicate with linear scanning explicitly selected; compare examined rows and time.',['Students'],'linear'),
 q('trie','Indexes & plans','Search name prefix',"EXPLAIN ANALYZE SELECT ID, Name FROM Students WHERE Name STARTS WITH 'An';",'DBX supports STARTS WITH as its prefix-search syntax. The optimizer may choose trie traversal.'),
 q('lru','Indexes & plans','Repeat a cached query','SELECT * FROM Students WHERE ID = 103;','Run the identical query twice in autocommit with Automatic strategy. The second execution should show an LRU cache HIT unless another write invalidates it.'),
 q('join','Joins','Join students with departments','SELECT s.Name, d.DepartmentName, s.Marks FROM Students AS s INNER JOIN Departments AS d ON s.Department = d.DepartmentName ORDER BY s.ID;','Inner equijoin matches department names. Automatic optimizer selects the join strategy.',['Students','Departments']),
 q('join-filter','Joins','Filtered join','SELECT s.Name, d.DepartmentName, s.Marks FROM Students AS s JOIN Departments AS d ON s.Department = d.DepartmentName WHERE s.Marks >= 80 ORDER BY s.ID;','Filter students before matching department records.',['Students','Departments']),
 ...['nested','hash'].map(strategy=>q('join-'+strategy,'Joins',strategy==='nested'?'Compare nested-loop JOIN':'Compare hash JOIN','EXPLAIN ANALYZE SELECT s.Name, d.DepartmentName FROM Students AS s JOIN Departments AS d ON s.Department = d.DepartmentName ORDER BY s.ID;',strategy==='nested'?'Compare every candidate pair. Check comparisons in Execution details.':'Build hash buckets on the smaller input, probe from the other input, and verify collisions. Compare with nested-loop output.',['Students','Departments'],strategy)),
 q('create','Practice CRUD','1. Create practice table',practiceSchema,'Defines INT, REAL, TEXT, primary key and NOT NULL. Run once in autocommit. This dedicated table keeps demonstration writes separate from application data.',[],'auto',true,'VivaPractice'),
 q('insert','Practice CRUD','2. Insert three practice records',practiceRows,'One atomic multi-row INSERT. Run once; duplicate primary keys are rejected.',['VivaPractice'],'auto',true),
 q('practice-read','Practice CRUD','3. Inspect practice records','SELECT * FROM VivaPractice ORDER BY ID;','Show the rows before and after each change.',['VivaPractice']),
 q('update','Practice CRUD','4. Update one record','UPDATE VivaPractice SET Marks = 95 WHERE ID = 2;','The WHERE clause restricts the update to ID 2. The C transaction engine writes a new record version.',['VivaPractice'],'auto',true),
 q('delete','Practice CRUD','5. Delete one record','DELETE FROM VivaPractice WHERE ID = 3;','Delete one selected practice row through versioned storage. The confirmation prompt remains enabled.',['VivaPractice'],'auto',true),
 q('reinsert','Practice CRUD','6. Restore deleted practice record',"INSERT INTO VivaPractice VALUES (3, 'Anu', 85, NULL);",'Run after deleting ID 3. A duplicate primary key is rejected if it already exists.',['VivaPractice'],'auto',true),
 q('practice-null','Practice CRUD','Find NULL notes','SELECT ID, Name FROM VivaPractice WHERE Note IS NULL;','Illustrates NULL filtering on actual practice rows.',['VivaPractice']),
 q('duplicate','Practice CRUD','Test duplicate key rejection',"INSERT INTO VivaPractice VALUES (1, 'Duplicate', 99, NULL);",'Run after inserting the original rows. The expected result is a duplicate primary key error, with the original record preserved.',['VivaPractice'],'auto',true),
 q('begin','Transactions','1. Begin transaction','BEGIN TRANSACTION;','Starts a snapshot transaction and selects it for subsequent SQL statements. Finish any previously selected transaction first.',[],'auto',true),
 q('txupdate','Transactions','2. Stage an update','UPDATE VivaPractice SET Marks = 70 WHERE ID = 1;','Run within the selected transaction. This example uses ID 1 in VivaPractice.',['VivaPractice'],'auto',true),
 q('txread','Transactions','3. Read inside transaction','SELECT * FROM VivaPractice WHERE ID = 1;','The selected transaction sees its staged write.',['VivaPractice']),
 q('rollback','Transactions','4. Roll back changes','ROLLBACK;','Discard staged writes in the selected transaction, then run the read again to verify the prior committed value.',[],'auto',true),
 q('commit','Transactions','Alternative: commit changes','COMMIT;','Persists staged writes in the selected transaction. Use instead of rollback only when you intend to keep them.',[],'auto',true),
 q('train-all','Train reservations','View booking requests','SELECT * FROM TrainRequests ORDER BY ID;','The railway solver consumes these numeric requests in ID order.',['TrainRequests']),
 q('train-group','Train reservations','Find large groups','SELECT ID, BoardAt, LeaveAt, PartySize FROM TrainRequests WHERE PartySize >= 3 ORDER BY PartySize DESC;','Identify groups that need multiple adjacent compatible seats.',['TrainRequests']),
 q('train-leg','Train reservations','Find trips crossing a leg','SELECT * FROM TrainRequests WHERE BoardAt <= 3 AND LeaveAt > 3 ORDER BY ID;','Returns journeys occupying the segment between stations 3 and 4; the allocator tests the equivalent occupancy using bitmaps.',['TrainRequests']),
 q('train-count','Train reservations','Count booking requests','SELECT COUNT(*) FROM TrainRequests;','Counts group requests, not individual passengers.',['TrainRequests']),
 q('train-add','Train reservations','Add a booking request','INSERT INTO TrainRequests VALUES (7, 2, 5, 2);','Adds sample request 7 to the actual railway source table. Run only if ID 7 is unused. Reopen the planner and Run from table to calculate seats.',['TrainRequests'],'auto',true),
 q('train-remove','Train reservations','Remove sample request 7','DELETE FROM TrainRequests WHERE ID = 7;','Removes only request 7 from the railway source table. Run from table again to rebuild the allocation. For protected cancellation of confirmed seats, use the planner cancellation action.',['TrainRequests'],'auto',true),
 q('exam-all','Exam recovery','View hall inputs','SELECT * FROM ExamRooms ORDER BY ID;','The flow solver uses these room capacities, demands, accessibility limits and closure flags.',['ExamRooms']),
 q('exam-closed','Exam recovery','Find closed halls','SELECT ID, Capacity, Demand FROM ExamRooms WHERE Closed = 1;','Find halls marked closed. The C solver builds closure intervals and removes their sink capacity.',['ExamRooms']),
 q('exam-open','Exam recovery','Find available halls','SELECT ID, Capacity, StepFree FROM ExamRooms WHERE Closed = 0 ORDER BY Capacity DESC;','Show open-room capacity in descending order.',['ExamRooms']),
 q('exam-access','Exam recovery','Find accessibility demand','SELECT ID, NeedsAccess, StepFree FROM ExamRooms WHERE NeedsAccess > 0 ORDER BY ID;','Identify groups requiring step-free seats. The flow graph restricts those students to compatible capacity.',['ExamRooms']),
 q('exam-close','Exam recovery','Close Ashoka hall','UPDATE ExamRooms SET Closed = 1 WHERE ID = 1;','Changes the actual exam source table. Run from table again in Exam recovery to remove Ashoka capacity and recompute allocations.',['ExamRooms'],'auto',true),
 q('exam-reopen','Exam recovery','Reopen Ashoka hall','UPDATE ExamRooms SET Closed = 0 WHERE ID = 1;','Restores Ashoka availability in the source data. Rerun the planner to see capacity return.',['ExamRooms'],'auto',true)
];
export function libraryFor(tables:Table[]):Example[]{
 const dynamic=tables.flatMap(t=>{
  const safe=/^[A-Za-z_][A-Za-z0-9_]*$/.test(t.name),cols=t.columns.map(c=>c.name);
  if(!safe)return [];
  const result=[q('table-'+t.name,'Your tables','View '+t.name,'SELECT * FROM '+t.name+' LIMIT 25;','Read real workspace records without changing them.',[t.name]),q('count-'+t.name,'Your tables','Count '+t.name,'SELECT COUNT(*) FROM '+t.name+';','Count visible rows in this table.',[t.name])];
  if(/^Tickets\d+$/.test(t.name)&&cols.includes('FirstSeat'))result.push(q('wait-'+t.name,'Train reservations','Waitlisted in '+t.name,'SELECT * FROM '+t.name+' WHERE FirstSeat = 0;','Zero seat means the group was waitlisted in this saved allocation snapshot.',[t.name]));
  if(/^Seating\d+$/.test(t.name)&&cols.includes('Unplaced'))result.push(q('unplaced-'+t.name,'Exam recovery','Unplaced in '+t.name,'SELECT * FROM '+t.name+' WHERE Unplaced > 0;','Show unplaced demand in this saved examination snapshot.',[t.name]));
  return result;
 });
 return [...examples,...dynamic];
}
