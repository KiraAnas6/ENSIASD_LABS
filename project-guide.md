# HOW TO RUN THE PROJECT
## frontend
1. swtich to frontend
``` bash 
npm install # install dependencies
```
2. change .env file to reference backend , and have freedom to change default values in **src/constants/index.jsx** 
``` bash
npm run dev # run devlopement mode 
```
3. to run test
```
npm run test
```
## backend
1. get connection string and database , put in env and change default values like cors 
2. change in run.py for the inital admin credentials ( if email changed it will create a blind account that is invisible by the system so use that email carefully and changing it is porhibited on thd admin )
3. 
``` bash
python -m venv venv # create virutal environement
```
4. activate venv
``` bash
./venv/Scripts/activate
```
5. install 
``` bash
pip install -r requirements.txt
```
6. to run test use this
``` bash
python run.py test
```
7. to run project 
```
python run.py
```
