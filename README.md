
## NEW WORK TO BE DONE.
1. code clean up ( me )
2. frontend cancel process , transfer process ( ilyasse ) ( wait for aya), resettting password from admin , renaming for the admin for classrooms ( wait for aya ) , adding pagination to routes of reservations/me and /classrooms/availability (aya)
``` py
# this is some devious work this will crash the database , in the future we never call everything from db , always use pagination limit and offset
labs = db.session.scalars(
        select(Lab)
        .where(Lab.deleted.is_(False), Lab.active.is_(True))
        .order_by(Lab.name.asc())
    ).all()
```
and for ilyasse you should consume the api to add the filters into the page , and don't event the weel use the code I put , you've done it multiple time , use this as default page size , you will find it the pages that need pagination
``` js
import { PAGE_SIZE } from "../constants/index"
```
3. backend logic handle in room removal and user removal ( aya )
    1. if a room get removed , just cancel of upcoming reservations to that class and set deleted to True that's it . 
    2. if a user get removed , 
        - first send a delete request to /users/id 
        - verify if the sender is an admin if so then continue
        - then cancel of all there reservations
        - then just disable there account
     so just modify this route 
    ``` py
     @api_bp.route("/users/<int:user_id>", methods=["PATCH", "PUT"])
    ```
    3. rename => just send a path requst to 
    ``` py
    HTTP => DELETE => /classrooms/<id:int> 
    ```
    and free all the rooms linkded to that roooms

4. profile should fetch data not hold an id and just send it for deactiviation ( ilyasse )
    - first some modifications in teachers page I will handle it .
    - but profile component should be refactored by you.


## NEW FEATURE TRANSFER OWNERSHIP OF A CLASS.
let's suppose 2 teachers do settle and one decide to drop the reservations of that class , and the other want it , there is a slight chance that class might be taken by other teacher if not fast enough . so the process will go as this.
### frontend : ilyasse  
if reservation id == getPaylod()?.id  if this is true then show a specail buttun just for owner that say transfer 
- the request will contain 2 things , roomId and userId
- send the request to this route => /reservations/transfer 
### BACKEND ; aya
- first take the id of classroom and the teacher that will receive ownership
- verify that they both exist in db and not deactivate or anthing such 
- check if the source user realy have ownership for that class if so . get acces to user using **get_current_active_user**
- free the room first , just cancel it . by updating status to **cancelled**
- then give it to the teacher using his id.
- then return a 200 responde status , stating that operation went smoothly



---


## Your upcoming tasks , delivery time : 16:00
BEFORE YOU CONTINUE READING ANY ESSAY TO PUSH A MASS CODE VOLUME WITHOUT A PROPER EXPLAINNING IT WILL BE REJECTED BY ME . 
AND IF IT IS IMPLEMENTED DON'T INVENT THE WEELS READ THE OTHER FILES TO KNOW WHAT'S GOING ON .



## AYA - BACKEND
* you should add restrictions on time , the teacher cannot reserve a classroom outside of the work hours like 20 to 22 , and connot reserve the classroms on holidays
* you should write the test of api in the routes ( unit / integration )
* unit for the function in utils because they are the smallest piece of code you can test
* you should implement the api history that will just retreive the last operation from the lab model with paginatio and it is requre admin privelages I am talking here about the require_role decorator just see the examples I wrote there and you can see how it does work
* integration in the api
* if you installed a new dependancy you must add it by hand in the requirements.txt file after you install it just run this
``` 
pip freeze > requirements.txt
```
## ILYASSE
* you should enhace the ui as possible as you can , plus history component and home page that will redirect the user to the login page
* write the test of components like for example check if the component check the allowedRoles that can access certain feature like adding class
* and write intergatin test to see component how they behave with other like when firing a user event like clicking a button does the form show or not ?
* set up the intercepotors in the api so to show the failed states and sucess as a toast pop up for example login page it does not show an error in login .
CREDENTIALS TO LOG IN 
email : tst@example.com
password : admin123

```
TRY TO WORK TOGETHER IN HISTORY PART BECAUSE IT IS MUTUAL WORK ON THAT PART .
```
this is an admin account from it you can it as teacher account as you want but removing account can be a challenge for you.

SONG => MF DOOM 

