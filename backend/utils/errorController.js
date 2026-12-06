const AppError=require('./AppError');

const HandleTypeError=(err,req)=>{

    const message=`Can't find ${req.url} in this server`;
    return new AppError(message,404);
}

const HandleDuplicateError=(err)=>{

     const message=err.keyPattern&&err.keyPattern.username
       ?'That username is already in use. Please choose another.'
       :'That account detail is already in use.';
    return new AppError(message,400);
}

const HandleValidationError=(err)=>{

    const message=`Invalid Input data. Please Validate data`;
    return new AppError(message,400);
}


module.exports=(err,req,res,next)=>{

    let error=err;
    if(err.message==='TypeError')
    {
     error=HandleTypeError(err,req);
    }
    if(err.code===11000)
    {
        error=HandleDuplicateError(err);
    }
     if(err._message==='users validation failed')
    {
        error=HandleValidationError(err);
    }
     if(err.code==='LIMIT_FILE_SIZE')
     {
         error=new AppError('Voice notes must be 10 MB or smaller.',413);
     }

    if(!(error instanceof AppError))
    {
        console.error('Unhandled API error:', err);
        res.status(500).json({
            status:'fail',
            message:'Something went wrong'
        })
    }
    else{
    res.status(error.statusCode).json({
        status:error.status,
        message:error.message
    })
     }

}